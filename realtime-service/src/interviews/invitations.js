import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { ensure } from './policy.js';

// Called while holding the session row lock (or while creating the session).
export async function queueInvitation(db, session, email, moderator = false) {
  email = email.trim().toLowerCase();
  const { rows: [account] } = await db.query('SELECT id,role,enabled FROM app_users WHERE lower(email)=$1', [email]);
  ensure(!account || account.enabled, 400, 'This account is disabled');
  ensure(!moderator || account && ['ADMIN','INTERVIEWER'].includes(account.role), 400, 'Moderators must be registered staff');
  const { rows: [seats] } = await db.query(`SELECT
    (SELECT count(*) FROM interview_participants WHERE session_id=$1 AND status<>'REMOVED') +
    (SELECT count(*) FROM interview_invitations WHERE session_id=$1 AND claimed_user_id IS NULL) AS used`, [session.id]);
  ensure(Number(seats.used) < session.capacity, 409, 'Session is full, including pending invitations');
  const { rows } = await db.query(`SELECT 1 FROM interview_participants WHERE session_id=$1 AND user_id=$2 AND status<>'REMOVED'
    UNION ALL SELECT 1 FROM interview_invitations WHERE session_id=$1 AND email=$3`, [session.id, account?.id ?? null, email]);
  ensure(!rows.length, 409, 'Already invited; use Resend email for the existing invitation');
  await db.query(`INSERT INTO interview_invitations(id,session_id,email,role) VALUES($1,$2,$3,$4)`,
    [randomUUID(), session.id, email, moderator ? 'MODERATOR' : 'PARTICIPANT']);
}

export async function claimInvitations(pool, userId) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // The email comes from the enabled, verified application account, never a request field.
    const { rows } = await db.query(`SELECT i.id,i.session_id,i.role FROM interview_invitations i
      JOIN app_users u ON lower(u.email)=i.email
      JOIN interview_sessions s ON s.id=i.session_id
      WHERE u.id=$1 AND u.enabled AND u.email_verified AND i.claimed_user_id IS NULL
        AND (i.role='PARTICIPANT' OR u.role IN ('ADMIN','INTERVIEWER'))
        AND s.status<>'ENDED' AND s.recording_id IS NULL
      ORDER BY s.id FOR UPDATE OF s,i`, [userId]);
    for (const invitation of rows) {
      await db.query(`INSERT INTO interview_participants(session_id,user_id,role,can_edit)
        VALUES($1,$2,$3,$4) ON CONFLICT(session_id,user_id) DO NOTHING`,
        [invitation.session_id,userId,invitation.role,invitation.role==='MODERATOR']);
      await db.query('UPDATE interview_invitations SET claimed_user_id=$2 WHERE id=$1', [invitation.id,userId]);
    }
    await db.query('COMMIT');
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}

export function invitationMessage(row, origin, from) {
  const next = row.role === 'MODERATOR'
    ? `/interviewer/interviews/${row.session_id}`
    : `/student/interviews/${row.session_id}`;
  const link = new URL('/login', origin);
  link.searchParams.set('next', next);
  return { from, to: row.email, subject: `PrepPilot invitation: ${row.title.replace(/[\r\n]/g, ' ')}`,
    text: `You are invited to ${row.kind === 'GD' ? 'a group discussion' : 'a one-to-one interview'}: ${row.title}\n\n` +
      `Starts: ${new Date(row.scheduled_at).toISOString()} (UTC)\nDuration: ${row.duration_seconds / 60} minutes\n\n` +
      `Join: ${link.href}\n\nSign in or create an account using ${row.email}. Your invitation is linked to that verified email. ` +
      `Once signed in, open Live interviews and enter the waiting room. The moderator will admit you.\n` };
}

export class InvitationMailer {
  constructor(pool, env = process.env, transport) {
    this.pool = pool;
    this.origin = env.APP_PUBLIC_URL || 'http://localhost:8088';
    this.from = env.MAIL_FROM || 'no-reply@preppilot.local';
    this.transport = transport || nodemailer.createTransport({
      host: env.MAIL_HOST || 'mailpit', port: Number(env.MAIL_PORT || 1025),
      secure: env.MAIL_SMTP_SECURE === 'true', requireTLS: env.MAIL_SMTP_STARTTLS === 'true',
      auth: env.MAIL_SMTP_AUTH === 'true' ? { user: env.MAIL_USERNAME, pass: env.MAIL_PASSWORD } : undefined,
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
  }
  async deliver() {
    const db = await this.pool.connect();
    try {
      await db.query('BEGIN');
      const { rows: [row] } = await db.query(`SELECT i.*,s.title,s.kind,s.scheduled_at,s.duration_seconds
        FROM interview_invitations i JOIN interview_sessions s ON s.id=i.session_id
        WHERE i.delivery_status='PENDING' AND i.next_attempt_at<=now() AND s.status<>'ENDED'
        ORDER BY i.created_at LIMIT 1 FOR UPDATE OF i SKIP LOCKED`);
      if (row) {
        try {
          const result = await this.transport.sendMail(invitationMessage(row,this.origin,this.from));
          if (!result.accepted?.length) throw new Error('SMTP recipient rejected');
          await db.query(`UPDATE interview_invitations SET delivery_status='SENT',sent_at=now(),attempts=attempts+1 WHERE id=$1`,[row.id]);
        } catch {
          await db.query(`UPDATE interview_invitations SET attempts=attempts+1,
            delivery_status=CASE WHEN attempts>=4 THEN 'FAILED' ELSE 'PENDING' END,
            next_attempt_at=now()+interval '1 minute' WHERE id=$1`,[row.id]);
          console.error('Interview invitation delivery failed; check SMTP configuration');
        }
      }
      await db.query('COMMIT');
    } catch (error) { await db.query('ROLLBACK'); throw error; }
    finally { db.release(); }
  }
}
