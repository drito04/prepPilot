import { z } from 'zod';

export class InterviewError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function ensure(condition, status, message) {
  if (!condition) throw new InterviewError(status, message);
}
export const uuid = z.string().uuid();
export const createSession = z.object({
  title: z.string().trim().min(1).max(160), kind: z.enum(['INTERVIEW', 'GD']),
  scheduledAt: z.string().datetime({ offset: true }),
  durationSeconds: z.number().int().min(60).max(14400),
  capacity: z.number().int().min(2).max(30),
  studentEmail: z.string().trim().email().max(255).optional(),
}).refine(v => v.kind !== 'INTERVIEW' || v.capacity === 2, '1:1 interviews require capacity 2');
export const command = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start') }),
  z.object({ action: z.literal('end') }),
  z.object({ action: z.literal('coding'), enabled: z.boolean() }),
  z.object({ action: z.literal('language'), language: z.enum(['PYTHON','JAVA','CPP']) }),
  z.object({ action: z.literal('invite'), email: z.string().email(), moderator: z.boolean().default(false) }),
  z.object({ action: z.literal('resend-invite'), invitationId: uuid }),
  z.object({ action: z.literal('admit'), userId: uuid }),
  z.object({ action: z.literal('remove'), userId: uuid }),
  z.object({ action: z.literal('permission'), userId: uuid, canEdit: z.boolean(), canPublish: z.boolean() }),
  z.object({ action: z.literal('question:add'), prompt: z.string().trim().min(1).max(4000) }),
  z.object({ action: z.literal('warning'), userId: uuid, message: z.string().trim().min(1).max(500) }),
  z.object({ action: z.literal('consent'), consent: z.boolean() }),
  z.object({ action: z.literal('record-start') }),
  z.object({ action: z.literal('record-stop') }),
]);
export function member(session, participants, userId) {
  const p = participants.find(p => p.user_id === userId && p.status !== 'REMOVED');
  ensure(p, 403, 'You are not a participant in this session');
  return p;
}
export function live(session) {
  ensure(session.status === 'LIVE' && new Date(session.ends_at).getTime() > Date.now(), 409, 'Session is not live');
}
export function admitted(session, p) {
  live(session); ensure(p.status === 'ADMITTED', 403, 'Wait for moderator admission');
}
export function editor(session, p) {
  admitted(session, p);
  ensure(session.coding_enabled && p.can_edit, 403, 'Code editing is disabled');
}
export function moderator(p) { ensure(p.role === 'MODERATOR', 403, 'Moderator permission required'); }
