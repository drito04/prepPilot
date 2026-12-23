// Local legacy-auth smoke test. Creates and removes only its own synthetic records.
// Run from realtime-service: node --env-file=../.env scripts/check-interview-e2e.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import { io } from 'socket.io-client';
import * as Y from 'yjs';

const origin=process.env.INTERVIEW_TEST_ORIGIN||'http://localhost:8088';
const pool=new pg.Pool({host:process.env.INTERVIEW_TEST_DB_HOST||'127.0.0.1',port:Number(process.env.INTERVIEW_TEST_DB_PORT||5433),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD});
const users=['INTERVIEWER','STUDENT','STUDENT'].map((role,index)=>({id:randomUUID(),role,name:`Interview smoke ${index}`}));
const clients=[];let id;const doc=new Y.Doc();
const token=user=>jwt.sign({role:user.role},process.env.JWT_SECRET,{subject:user.id,expiresIn:600,algorithm:'HS256'});
async function request(user,path,body,status=200){
  const response=await fetch(`${origin}${path}`,{method:body===undefined?'GET':'POST',headers:{...(user?{Authorization:`Bearer ${token(user)}`} : {}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  const data=await response.json();assert.equal(response.status,status,`${path}: ${JSON.stringify(data)}`);return data;
}
const api=(user,path='',body,status)=>request(user,`/realtime-api/interviews${id?`/${id}`:''}${path}`,body,status);
const command=body=>api(users[0],'/commands',body);
async function connect(user){
  const client=io(`${origin}/interviews`,{transports:['websocket'],auth:{token:token(user)},reconnection:false});clients.push(client);
  await new Promise((resolve,reject)=>{client.once('connect',resolve);client.once('connect_error',reject);setTimeout(()=>reject(new Error('Socket connect timeout')),10000).unref();});return client;
}
async function emit(client,event,payload){const result=await client.timeout(10000).emitWithAck(event,{id,...payload});return result;}
async function sync(client){const result=await emit(client,'session:sync',{});assert.equal(result.ok,true);return result.data;}
async function source(client,value){
  const text=doc.getText('code');let update;const listener=bytes=>{update=bytes;};doc.on('update',listener);
  doc.transact(()=>{text.delete(0,text.length);text.insert(0,value);});doc.off('update',listener);
  const result=await emit(client,'code:update',{update:Buffer.from(update).toString('base64')});assert.equal(result.ok,true,JSON.stringify(result));
}
try {
  for(const user of users)await pool.query(`INSERT INTO app_users(id,email,password_hash,full_name,role,email_verified) VALUES($1,$2,'test-only-no-login',$3,$4,true)`,[user.id,`${user.id}@example.invalid`,user.name,user.role]);
  const created=await request(users[0],'/realtime-api/interviews',{title:'Temporary interview integration check',kind:'INTERVIEW',capacity:2,durationSeconds:600,scheduledAt:new Date().toISOString()},201);id=created.id;
  await pool.query(`INSERT INTO interview_participants(session_id,user_id,role,status) VALUES($1,$2,'PARTICIPANT','INVITED')`,[id,users[1].id]);
  await api(null,'',undefined,401);await api(users[2],'',undefined,403);
  const host=await connect(users[0]),candidate=await connect(users[1]);
  assert.equal((await emit(host,'session:join',{})).ok,true);assert.equal((await emit(candidate,'session:join',{})).ok,true);
  const waiting=await sync(candidate);assert.equal(waiting.document,null);assert.deepEqual(waiting.chat,[]);
  await api(users[1],'/run',{stdin:''},409);
  await command({action:'start'});await command({action:'coding',enabled:true});
  await api(users[1],'/run',{stdin:''},403);
  assert.equal((await emit(candidate,'code:update',{update:Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64')})).ok,false);
  await command({action:'admit',userId:users[1].id});await command({action:'permission',userId:users[1].id,canEdit:true,canPublish:true});
  await command({action:'question:add',prompt:'Read two integers and print their sum.'});
  assert.equal((await sync(candidate)).questions[0].prompt,'Read two integers and print their sum.');
  const cases=[
    ['PYTHON','print(sum(map(int,input().split())))','2 3\n','5'],
    ['JAVA','import java.util.*; public class Main { public static void main(String[] args) { Scanner s=new Scanner(System.in); System.out.println(s.nextInt()+s.nextInt()); }}','2 3\n','5'],
    ['CPP','#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b;}','2 3\n','5'],
  ];
  for(const [language,code,stdin,stdout] of cases){
    await command({action:'language',language});await source(candidate,code);
    const run=await api(users[1],'/run',{stdin});assert.equal(run.code,0,JSON.stringify(run));assert.equal(run.stdout.trim(),stdout);
    for(const client of [host,candidate]){const state=await sync(client);assert.equal(state.execution.stdout.trim(),stdout);const recovered=new Y.Doc();Y.applyUpdate(recovered,Buffer.from(state.document,'base64'));assert.equal(recovered.getText('code').toString(),code);recovered.destroy();}
    console.log(`PASS: ${language} real execution with stdin printed ${stdout}; both sockets recovered source and output`);
  }
  for(const [language,code] of [['JAVA','public class Main { broken }'],['CPP','int main(){broken}']]){
    await command({action:'language',language});await source(candidate,code);const result=await api(users[1],'/run',{stdin:''});assert.equal(result.status,'COMPILE_ERROR');assert.ok(result.stderr);console.log(`PASS: ${language} compilation failure shared diagnostics`);
  }
  await command({action:'language',language:'PYTHON'});await source(candidate,'raise RuntimeError("smoke runtime error")');
  const failure=await api(users[1],'/run',{stdin:''});assert.notEqual(failure.code,0);assert.match(failure.stderr,/smoke runtime error/);
  await source(candidate,'import time\ntime.sleep(2)\nprint(5)');
  const inFlight=api(users[1],'/run',{stdin:''});
  for(let attempt=0;attempt<30;attempt++){
    if((await sync(host)).executionRunning)break;
    if(attempt===29)throw new Error('Shared execution loading state was not published');
    await new Promise(resolve=>setTimeout(resolve,50));
  }
  await api(users[0],'/run',{stdin:''},429);
  await api(users[0],'/commands',{action:'language',language:'JAVA'},409);
  assert.equal((await inFlight).stdout.trim(),'5');assert.equal((await sync(host)).executionRunning,false);
  await source(candidate,'raise RuntimeError("smoke runtime error")');await api(users[1],'/run',{stdin:''});
  assert.equal((await emit(candidate,'chat:send',{body:'Synthetic session chat'})).ok,true);assert.equal((await sync(host)).chat.at(-1).body,'Synthetic session chat');
  candidate.disconnect();const rejoined=await connect(users[1]);assert.equal((await emit(rejoined,'session:join',{})).ok,true);assert.match((await sync(rejoined)).execution.stderr,/smoke runtime error/);
  await command({action:'permission',userId:users[1].id,canEdit:false,canPublish:true});
  await api(users[1],'/run',{stdin:''},403);assert.equal((await emit(rejoined,'code:update',{update:Buffer.from(Y.encodeStateAsUpdate(doc)).toString('base64')})).ok,false);
  await command({action:'permission',userId:users[1].id,canEdit:true,canPublish:true});
  await pool.query("UPDATE interview_sessions SET ends_at=now()-interval '1 second' WHERE id=$1",[id]);
  await api(users[1],'/run',{stdin:''},409);
  assert.equal((await emit(rejoined,'chat:send',{body:'Too late'})).ok,false);
  await command({action:'end'});await api(users[1],'/run',{stdin:''},409);
  console.log('PASS: authentication, membership, waiting isolation, admission, question, runtime error, chat, reconnect, permission revocation, deadline and end');
} finally {
  clients.forEach(client=>client.disconnect());doc.destroy();
  if(id){await pool.query('DELETE FROM interview_audit WHERE session_id=$1',[id]);await pool.query('DELETE FROM interview_sessions WHERE id=$1',[id]);}
  await pool.query('DELETE FROM app_users WHERE id=ANY($1::uuid[])',[users.map(user=>user.id)]);await pool.end();
}
