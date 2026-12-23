// Creates a disposable room for two existing members; sends no email.
// node --env-file=../.env scripts/browser-interview-fixture.mjs create REFERENCE_SESSION_UUID
// node --env-file=../.env scripts/browser-interview-fixture.mjs remove CREATED_SESSION_UUID
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
const pool=new pg.Pool({host:'127.0.0.1',port:5432,database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD});
const [action,reference]=process.argv.slice(2);assert.match(reference||'',/^[a-f0-9-]{36}$/);
const db=await pool.connect();
try {
  await db.query('BEGIN');
  if(action==='create'){
    const {rows:people}=await db.query('SELECT user_id,role FROM interview_participants WHERE session_id=$1',[reference]);
    assert.equal(people.length,2);const owner=people.find(p=>p.role==='MODERATOR');assert.ok(owner);
    const id=randomUUID();
    await db.query(`INSERT INTO interview_sessions(id,title,kind,owner_id,scheduled_at,duration_seconds,capacity) VALUES($1,'Workspace browser verification','INTERVIEW',$2,now(),1800,2)`,[id,owner.user_id]);
    for(const p of people)await db.query('INSERT INTO interview_participants(session_id,user_id,role,status,can_edit) VALUES($1,$2,$3,$4,$5)',[id,p.user_id,p.role,p.role==='MODERATOR'?'ADMITTED':'INVITED',p.role==='MODERATOR']);
    console.log(id);
  }else if(action==='remove'){
    const {rows}=await db.query("SELECT id FROM interview_sessions WHERE id=$1 AND title='Workspace browser verification'",[reference]);assert.equal(rows.length,1);
    await db.query('DELETE FROM interview_audit WHERE session_id=$1',[reference]);await db.query('DELETE FROM interview_sessions WHERE id=$1',[reference]);console.log('Removed disposable browser verification room');
  }else throw new Error('Use create or remove');
  await db.query('COMMIT');
}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();await pool.end();}
