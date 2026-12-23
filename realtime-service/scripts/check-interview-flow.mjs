// Run inside the realtime container after migrations. Uses an isolated schema,
// synthetic users, and a fake SMTP transport; never sends mail to real people.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { InterviewStore } from '../src/interviews/store.js';
import { InterviewService } from '../src/interviews/service.js';
import { InvitationMailer } from '../src/interviews/invitations.js';

const config={host:process.env.DB_HOST,database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD};
const control=new pg.Pool(config);
const schema='interview_check_'+randomUUID().replaceAll('-','');
assert.match(schema,/^interview_check_[a-f0-9]{32}$/);
const pool=new pg.Pool({...config,options:`-c search_path=${schema},public`});
try {
  await control.query(`CREATE SCHEMA ${schema}`);
  for (const table of ['app_users','interview_sessions','interview_participants','interview_chat','interview_audit','interview_invitations','interview_questions','interview_proctor_events']) {
    await control.query(`CREATE TABLE ${schema}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  const owner=randomUUID(),student=randomUUID(),outsider=randomUUID();
  for (const [id,email,role,verified] of [[owner,'host@example.invalid','ADMIN',true],[student,'student@example.invalid','STUDENT',false],[outsider,'outsider@example.invalid','STUDENT',true]]) {
    await pool.query(`INSERT INTO app_users(id,email,password_hash,full_name,role,email_verified) VALUES($1,$2,'test-only','Test User',$3,$4)`,[id,email,role,verified]);
  }
  const media={remove:async()=>{},close:async()=>{}};
  const service=new InterviewService(new InterviewStore(pool),media,'http://core-service:8080');
  const {id}=await service.create({userId:owner,role:'ADMIN'},{title:'Invitation flow check',kind:'INTERVIEW',scheduledAt:new Date().toISOString(),durationSeconds:1800,capacity:2,studentEmail:'student@example.invalid'});
  // Regresses the ambiguous ORDER BY that broke the admin waiting-room snapshot.
  assert.equal((await service.store.snapshot(id,owner)).participants[0].status,'ADMITTED');
  await assert.rejects(service.change(id,owner,{action:'invite',email:'third@example.invalid',moderator:false}),/full/);
  assert.equal((await service.list(student)).length,0);
  await pool.query('UPDATE app_users SET email_verified=true WHERE id=$1',[student]);
  assert.equal((await service.list(student)).length,1);
  await assert.rejects(service.join(id,outsider),/not a participant/);
  await service.join(id,student);
  assert.equal((await service.store.snapshot(id,student)).participants[0].status,'WAITING');
  await service.change(id,owner,{action:'start'});
  await service.change(id,owner,{action:'admit',userId:student});
  await service.chat(id,student,'Hello interviewer');
  const state=await service.store.snapshot(id,owner);
  assert.equal(state.participants.length,2);
  assert.equal(state.chat[0].body,'Hello interviewer');
  assert.equal((await service.store.snapshot(id,student)).participants.length,2);
  let sent;
  await new InvitationMailer(pool,{APP_PUBLIC_URL:'http://localhost:8088'},{sendMail:async message=>{sent=message;return {accepted:[message.to]};}}).deliver();
  assert.equal(sent.to,'student@example.invalid');
  assert.equal((await pool.query('SELECT delivery_status FROM interview_invitations')).rows[0].delivery_status,'SENT');
  if (process.argv.includes('--mailpit')) {
    await pool.query("UPDATE interview_invitations SET delivery_status='PENDING',next_attempt_at=now()");
    // Explicitly targets the local capture inbox, regardless of production SMTP settings.
    await new InvitationMailer(pool,{MAIL_HOST:'mailpit',MAIL_PORT:'1025',APP_PUBLIC_URL:'http://localhost:8088'}).deliver();
    assert.equal((await pool.query('SELECT delivery_status FROM interview_invitations')).rows[0].delivery_status,'SENT');
    console.log('PASS: real SMTP invitation accepted by local Mailpit');
  }
  console.log('PASS: admin snapshot, email seat reservation, verified-email claim, outsider rejection, waiting/admission, two-person chat, invitation delivery');
} finally {
  await pool.end();
  await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await control.end();
}
