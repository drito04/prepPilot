import { randomUUID } from 'node:crypto';
import * as Y from 'yjs';
import { admitted, editor, ensure, live, moderator } from './policy.js';
import { applyDocument } from './store.js';
import { claimInvitations, queueInvitation } from './invitations.js';

export class InterviewService {
  constructor(store, media, coreOrigin) { this.store = store; this.media = media; this.coreOrigin = coreOrigin; }
  async create(user, input) {
    ensure(['ADMIN','INTERVIEWER'].includes(user.role), 403, 'Staff permission required');
    const id = randomUUID();
    const db = await this.store.pool.connect();
    try {
      await db.query('BEGIN');
      await db.query(`INSERT INTO interview_sessions(id,title,kind,owner_id,scheduled_at,duration_seconds,capacity)
        VALUES($1,$2,$3,$4,$5,$6,$7)`, [id,input.title,input.kind,user.userId,input.scheduledAt,input.durationSeconds,input.capacity]);
      await db.query(`INSERT INTO interview_participants(session_id,user_id,role,status,can_edit)
        VALUES($1,$2,'MODERATOR','ADMITTED',true)`, [id,user.userId]);
      if (input.studentEmail) await queueInvitation(db,{id,capacity:input.capacity},input.studentEmail);
      await db.query('COMMIT');
      return { id };
    } catch (e) { await db.query('ROLLBACK'); throw e; } finally { db.release(); }
  }
  async list(userId) {
    await claimInvitations(this.store.pool,userId);
    const { rows } = await this.store.pool.query(`SELECT s.id,s.title,s.kind,s.status,s.scheduled_at AS "scheduledAt"
      FROM interview_sessions s JOIN interview_participants p ON p.session_id=s.id
      WHERE p.user_id=$1 AND p.status<>'REMOVED' ORDER BY s.scheduled_at DESC LIMIT 100`, [userId]);
    return rows;
  }
  async join(id, userId) {
    await claimInvitations(this.store.pool,userId);
    await this.store.transaction(id,userId, async ({ db, session:s, p }) => {
      ensure(s.status !== 'ENDED',409,'Session has ended');
      if (p.status === 'INVITED') await db.query(`UPDATE interview_participants SET status='WAITING' WHERE session_id=$1 AND user_id=$2`,[id,userId]);
    });
  }
  async change(id, userId, c) {
    await this.store.transaction(id,userId,async ({ db, session:s, participants, p }) => {
      ensure(s.status !== 'ENDED',409,'Session has ended');
      if (c.action !== 'consent') { moderator(p); ensure(p.status==='ADMITTED',403,'Moderator admission required'); }
      const target = c.userId ? participants.find(v => v.user_id === c.userId && v.status !== 'REMOVED') : null;
      if (c.userId) ensure(target,404,'Participant not found');
      const stopRecording = async () => {
        if (s.recording_id) {
          await this.media.stopRecording(s.recording_id);
          await db.query(`UPDATE interview_sessions SET recording_status='STOPPED',recording_id=NULL WHERE id=$1`,[id]);
        }
      };
      switch(c.action) {
        case 'start':
          ensure(s.status === 'SCHEDULED',409,'Session already started');
          ensure(new Date(s.scheduled_at).getTime() <= Date.now()+15*60*1000,409,'Session may start 15 minutes before its schedule');
          await db.query(`UPDATE interview_sessions SET status='LIVE',started_at=now(),ends_at=now()+duration_seconds*interval '1 second' WHERE id=$1`,[id]); break;
        case 'end':
          await stopRecording();
          for(const peer of participants) await this.media.remove(id,peer.user_id);
          await this.media.close(id);
          await db.query(`UPDATE interview_sessions SET status='ENDED',ended_at=now(),coding_enabled=false WHERE id=$1`,[id]); break;
        case 'coding':
          live(s); await db.query('UPDATE interview_sessions SET coding_enabled=$2 WHERE id=$1',[id,c.enabled]); break;
        case 'language':
          editor(s,p);
          ensure(!s.execution_started_at || Date.now()-new Date(s.execution_started_at).getTime()>45000,409,'Wait for the current execution before changing language');
          await db.query('UPDATE interview_sessions SET language=$2 WHERE id=$1',[id,c.language]); break;
        case 'invite': {
          ensure(!s.recording_id,409,'Stop recording before changing the roster');
          await queueInvitation(db,s,c.email,c.moderator); break;
        }
        case 'resend-invite': {
          const result = await db.query(`UPDATE interview_invitations SET delivery_status='PENDING',attempts=0,next_attempt_at=now()
            WHERE id=$1 AND session_id=$2 AND (sent_at IS NULL OR sent_at<now()-interval '1 minute') RETURNING id`,[c.invitationId,id]);
          ensure(result.rows.length,409,'Wait a minute before resending, or check the invitation'); break;
        }
        case 'admit':
          live(s); ensure(!s.recording_id,409,'Stop recording before admitting participants');
          ensure(target.status === 'WAITING',409,'Participant must enter the waiting room first');
          await db.query(`UPDATE interview_participants SET status='ADMITTED',recording_consent=false WHERE session_id=$1 AND user_id=$2`,[id,c.userId]); break;
        case 'remove':
          ensure(c.userId !== s.owner_id,409,'Cannot remove the session owner');
          await stopRecording(); await this.media.remove(id,c.userId);
          await db.query(`UPDATE interview_participants SET status='REMOVED',recording_consent=false,media_expires_at=NULL WHERE session_id=$1 AND user_id=$2`,[id,c.userId]); break;
        case 'permission':
          ensure(target.role !== 'MODERATOR',409,'Moderator permissions cannot be changed');
          await this.media.permission(id,c.userId,c.canPublish);
          await db.query('UPDATE interview_participants SET can_edit=$3,can_publish=$4 WHERE session_id=$1 AND user_id=$2',[id,c.userId,c.canEdit,c.canPublish]); break;
        case 'question:add': {
          ensure(s.status !== 'ENDED',409,'Session has ended');
          const {rows:[position]} = await db.query('SELECT coalesce(max(position)+1,0) AS position FROM interview_questions WHERE session_id=$1',[id]);
          await db.query('INSERT INTO interview_questions(id,session_id,prompt,position,assigned_by) VALUES($1,$2,$3,$4,$5)',
            [randomUUID(),id,c.prompt,position.position,userId]); break;
        }
        case 'warning': {
          live(s); ensure(target && target.role !== 'MODERATOR' && target.status === 'ADMITTED',404,'Admitted participant not found');
          await db.query(`INSERT INTO interview_proctor_events(id,session_id,user_id,client_event_id,event_type,detail,violation_count)
            VALUES($1,$2,$3,$4,'MODERATOR_WARNING',$5,0)`,
            [randomUUID(),id,c.userId,randomUUID(),JSON.stringify({message:c.message,issuedBy:userId})]); break;
        }
        case 'consent':
          admitted(s,p);
          if (!c.consent) await stopRecording();
          await db.query('UPDATE interview_participants SET recording_consent=$3 WHERE session_id=$1 AND user_id=$2',[id,userId,c.consent]); break;
        case 'record-start': {
          live(s); ensure(!s.recording_id,409,'Recording already started');
          ensure(participants.filter(v=>v.status==='ADMITTED').every(v=>v.recording_consent),409,'Every admitted participant must consent');
          const recordingId = await this.media.startRecording(id);
          await db.query(`UPDATE interview_sessions SET recording_id=$2,recording_status='STARTING' WHERE id=$1`,[id,recordingId]);
          s.recording_id=recordingId; break;
        }
        case 'record-stop': await stopRecording(); break;
      }
      await db.query('INSERT INTO interview_audit(session_id,actor_id,action,detail) VALUES($1,$2,$3,$4)',[id,userId,c.action,JSON.stringify({...c,egressId:s.recording_id||undefined})]);
    });
  }
  async reportProctor(id,userId,input) {
    return this.store.transaction(id,userId,async({db,session:s,p})=> {
      live(s); ensure(p.role !== 'MODERATOR' && p.status === 'ADMITTED',403,'Only admitted students can report monitoring events');
      const allowedSignals = new Set(['TAB_HIDDEN','WINDOW_BLUR','FULLSCREEN_EXIT','NAVIGATION_ATTEMPT']);
      const signals = [...new Set(input.signals)].filter(value=>allowedSignals.has(value));
      ensure(signals.length <= 4,400,'Invalid monitoring signals');
      if (input.phase === 'instant') {
        ensure(['NAVIGATION_ATTEMPT','LEAVE_REQUEST'].includes(input.eventType),400,'Invalid instant event');
        await db.query(`INSERT INTO interview_proctor_events(id,session_id,user_id,client_event_id,event_type,signals,ended_at,duration_ms)
          VALUES($1,$2,$3,$4,$5,$6,now(),0) ON CONFLICT(session_id,user_id,client_event_id) DO NOTHING`,
          [randomUUID(),id,userId,input.eventId,input.eventType,JSON.stringify(signals)]);
      } else if (input.phase === 'begin') {
        await db.query(`INSERT INTO interview_proctor_events(id,session_id,user_id,client_event_id,event_type,signals)
          VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(session_id,user_id,client_event_id)
          DO UPDATE SET signals=EXCLUDED.signals WHERE interview_proctor_events.ended_at IS NULL`,
          [randomUUID(),id,userId,input.eventId,input.eventType,input.eventType==='ATTENTION_LOST'?JSON.stringify(signals):'[]']);
      } else {
        const update = input.phase === 'end'
          ? await db.query(`UPDATE interview_proctor_events SET signals=$4,ended_at=coalesce(ended_at,now()),
              duration_ms=coalesce(duration_ms,least(3600000,greatest(0,coalesce($5,floor(extract(epoch from (now()-started_at))*1000)::integer))))
              WHERE session_id=$1 AND user_id=$2 AND client_event_id=$3 RETURNING id,event_type AS "eventType",signals,started_at AS "startedAt",ended_at AS "endedAt",duration_ms AS "durationMs"`,
            [id,userId,input.eventId,JSON.stringify(signals),input.durationMs??null])
          : await db.query(`UPDATE interview_proctor_events SET signals=$4 WHERE session_id=$1 AND user_id=$2 AND client_event_id=$3 AND ended_at IS NULL
              RETURNING id,event_type AS "eventType",signals,started_at AS "startedAt",ended_at AS "endedAt",duration_ms AS "durationMs"`,
            [id,userId,input.eventId,JSON.stringify(signals)]);
        ensure(update.rows.length,404,'Monitoring event not found');
      }
      const {rows:[event]} = await db.query(`SELECT id,event_type AS "eventType",signals,detail,started_at AS "startedAt",ended_at AS "endedAt",duration_ms AS "durationMs"
        FROM interview_proctor_events WHERE session_id=$1 AND user_id=$2 AND client_event_id=$3`,[id,userId,input.eventId]);
      const {rows:[summary]} = await db.query(`SELECT count(*)::integer AS "violationCount" FROM interview_proctor_events
        WHERE session_id=$1 AND user_id=$2 AND violation_count>0`,[id,userId]);
      return {...event,userId,name:p.full_name,violationCount:summary.violationCount};
    });
  }
  async mediaToken(id,user) {
    return this.store.transaction(id,user.userId,async ({db,session:s,p})=> {
      admitted(s,p);
      const result = await this.media.token(s,p,user.name,user.exp);
      await db.query('UPDATE interview_participants SET media_expires_at=to_timestamp($3) WHERE session_id=$1 AND user_id=$2',[id,user.userId,user.exp]);
      return result;
    });
  }
  async update(id,userId,bytes) {
    return this.store.transaction(id,userId,async ({db,session:s,p})=> {
      editor(s,p);
      const document = applyDocument(s.document,bytes);
      await db.query('UPDATE interview_sessions SET document=$2 WHERE id=$1',[id,document]);
      return document.toString('base64');
    });
  }
  async chat(id,userId,body) {
    return this.store.transaction(id,userId,async ({db,session:s,p})=> {
      admitted(s,p);
      const {rows:[message]} = await db.query(`INSERT INTO interview_chat(id,session_id,user_id,body) VALUES($1,$2,$3,$4)
        RETURNING id,user_id AS "userId",body,created_at AS "createdAt"`,[randomUUID(),id,userId,body]);
      return {...message,name:p.full_name};
    });
  }
  async run(id,user,token,stdin,onStarted=()=>{}) {
    const payload = await this.store.transaction(id,user.userId,async ({db,session:s,p})=> {
      editor(s,p);
      ensure(!s.execution_started_at || Date.now()-new Date(s.execution_started_at).getTime()>45000,429,'Execution already in progress');
      const doc = new Y.Doc();
      try {
        if(s.document) Y.applyUpdate(doc,s.document);
        const sourceCode = doc.getText('code').toString();
        ensure(sourceCode.trim(),400,'Source code is empty');
        await db.query('UPDATE interview_sessions SET execution_started_at=now() WHERE id=$1',[id]);
        return {sourceCode,language:s.language,stdin};
      } finally { doc.destroy(); }
    });
    try {
      onStarted();
      const response = await fetch(new URL(`/api/interviews/${id}/run`,this.coreOrigin),{
        method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(40000),redirect:'error'});
      ensure(response.ok,response.status===403?403:503,'Code execution failed; check Piston availability');
      const result = {...await response.json(),language:payload.language,sourceCode:payload.sourceCode,stdin:payload.stdin,executedAt:new Date().toISOString(),userId:user.userId};
      await this.store.pool.query('UPDATE interview_sessions SET execution=$2,execution_started_at=NULL WHERE id=$1',[id,JSON.stringify(result)]);
      return result;
    } finally { await this.store.pool.query('UPDATE interview_sessions SET execution_started_at=NULL WHERE id=$1',[id]); }
  }
}
