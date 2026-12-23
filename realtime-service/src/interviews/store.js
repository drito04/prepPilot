import * as Y from 'yjs';
import { ensure, member } from './policy.js';

export class InterviewStore {
  constructor(pool) { this.pool = pool; }
  async transaction(id, userId, fn) {
    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      const { rows: [session] } = await db.query('SELECT * FROM interview_sessions WHERE id=$1 FOR UPDATE', [id]);
      ensure(session, 404, 'Session not found');
      const { rows: participants } = await db.query(`SELECT p.*,u.full_name,u.email,u.enabled FROM interview_participants p
        JOIN app_users u ON u.id=p.user_id WHERE session_id=$1 ORDER BY p.role,p.user_id`, [id]);
      const p = userId ? member(session, participants, userId) : null;
      if (p) ensure(p.enabled, 403, 'Account disabled');
      const result = await fn({ db, session, participants, p });
      await db.query('COMMIT');
      return result;
    } catch (e) { await db.query('ROLLBACK'); throw e; }
    finally { db.release(); }
  }
  async snapshot(id, userId) {
    return this.transaction(id, userId, async ({ db, session: s, participants, p }) => {
      const allowed = p.status === 'ADMITTED';
      const moderatorView = p.role === 'MODERATOR' && p.status === 'ADMITTED';
      const { rows: chat } = allowed ? await db.query(`SELECT c.id,c.user_id AS "userId",u.full_name AS name,c.body,c.created_at AS "createdAt"
        FROM interview_chat c JOIN app_users u ON u.id=c.user_id WHERE c.session_id=$1 ORDER BY c.created_at DESC,c.id DESC LIMIT 100`, [id]) : { rows: [] };
      const { rows: invitations } = moderatorView ? await db.query(`SELECT id,email,delivery_status AS "deliveryStatus",sent_at AS "sentAt",claimed_user_id AS "claimedUserId"
        FROM interview_invitations WHERE session_id=$1 ORDER BY created_at`, [id]) : { rows: [] };
      const { rows: questions } = allowed ? await db.query(`SELECT q.id,q.prompt,q.position,q.created_at AS "createdAt",u.full_name AS "assignedBy"
        FROM interview_questions q JOIN app_users u ON u.id=q.assigned_by WHERE q.session_id=$1 ORDER BY q.position`, [id]) : { rows: [] };
      const { rows: proctorEvents } = moderatorView ? await db.query(`SELECT e.id,e.user_id AS "userId",u.full_name AS name,
        e.client_event_id AS "clientEventId",e.event_type AS "eventType",e.signals,e.detail,e.started_at AS "startedAt",
        e.ended_at AS "endedAt",e.duration_ms AS "durationMs",e.violation_count AS "violationCount" FROM interview_proctor_events e
        JOIN app_users u ON u.id=e.user_id WHERE e.session_id=$1 ORDER BY e.started_at DESC,e.id DESC LIMIT 200`, [id]) : { rows: [] };
      const { rows: proctorWarnings } = allowed ? await db.query(`SELECT id,detail->>'message' AS message,started_at AS "issuedAt"
        FROM interview_proctor_events WHERE session_id=$1 AND user_id=$2 AND event_type='MODERATOR_WARNING'
        ORDER BY started_at DESC LIMIT 5`, [id,userId]) : { rows: [] };
      return { id: s.id, title: s.title, kind: s.kind, status: s.status, scheduledAt: s.scheduled_at,
        durationSeconds: s.duration_seconds, capacity: s.capacity, endsAt: s.ends_at, serverTime: new Date().toISOString(),
        codingEnabled: s.coding_enabled, language: s.language, execution: allowed ? s.execution : null,
        executionRunning: allowed && Boolean(s.execution_started_at && Date.now()-new Date(s.execution_started_at).getTime()<45000),
        document: allowed && s.document ? s.document.toString('base64') : null,
        recordingStatus: s.recording_status, invitations, questions, proctorEvents, proctorWarnings,
        participants: participants.filter(v => allowed || v.user_id === userId).map(v => ({ userId: v.user_id,
          name: v.full_name, role: v.role, status: v.status, canEdit: v.can_edit, canPublish: v.can_publish,
          recordingConsent: v.recording_consent })), chat: chat.reverse() };
    });
  }
}
export function applyDocument(current, update) {
  ensure(update.length <= 131072, 413, 'Update too large');
  const doc = new Y.Doc();
  try {
    if (current) Y.applyUpdate(doc, current);
    try { Y.applyUpdate(doc, update); } catch { ensure(false, 400, 'Invalid document update'); }
    ensure([...doc.share.keys()].every(k => k === 'code'), 400, 'Only source code can be synchronized');
    ensure(doc.getText('code').length <= 65536, 413, 'Source exceeds 64 KiB');
    const data = Buffer.from(Y.encodeStateAsUpdate(doc));
    ensure(data.length <= 2 * 1024 * 1024, 413, 'Document history limit reached; create a new session');
    return data;
  } finally { doc.destroy(); }
}
