import { describe, it, expect, vi } from 'vitest';
import { invitationMessage, InvitationMailer, claimInvitations, queueInvitation } from '../src/interviews/invitations.js';

describe('interview email invitations', () => {
  it('includes the time and sign-in return link without treating title as HTML', () => {
    const message = invitationMessage({ email:'student@example.com',title:'Technical <round>',kind:'INTERVIEW',
      session_id:'123',scheduled_at:'2026-12-07T12:00:00Z',duration_seconds:1800 },'https://prep.example','host@example.com');
    expect(message.to).toBe('student@example.com');
    expect(message.text).toContain('2026-12-07T12:00:00.000Z');
    expect(message.text).toContain('https://prep.example/login?next=%2Fstudent%2Finterviews%2F123');
    expect(message.html).toBeUndefined();
  });
  it('routes invited staff moderators to the interviewer workspace', () => {
    const message = invitationMessage({ email:'host@example.com',title:'GD',kind:'GD',role:'MODERATOR',
      session_id:'room-id',scheduled_at:'2026-12-07T12:00:00Z',duration_seconds:1800 },'https://prep.example','host@example.com');
    expect(message.text).toContain('next=%2Finterviewer%2Finterviews%2Froom-id');
  });
  it('reserves pending invitations in the capacity check', async () => {
    const query=vi.fn().mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[{used:2}]});
    await expect(queueInvitation({query},{id:'room',capacity:2},'student@example.com')).rejects.toThrow('Session is full');
    expect(query).toHaveBeenCalledTimes(2);
  });
  it('queues an unregistered email without creating an account', async () => {
    const query=vi.fn().mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[{used:1}]}).mockResolvedValue({rows:[]});
    await queueInvitation({query},{id:'room',capacity:2},'Student@Example.com');
    expect(query.mock.calls.at(-1)[1]).toEqual([expect.any(String),'room','student@example.com','PARTICIPANT']);
  });
  it('does not claim an invitation when no verified account matches', async () => {
    const query=vi.fn().mockResolvedValue({rows:[]}),release=vi.fn();
    await claimInvitations({connect:async()=>({query,release})},'outsider');
    expect(query.mock.calls.some(([sql])=>sql.includes('INSERT INTO interview_participants'))).toBe(false);
    expect(query.mock.calls[1][0]).toContain('u.email_verified');
    expect(release).toHaveBeenCalled();
  });
  it('keeps a rejected SMTP delivery retryable instead of marking it sent', async () => {
    const query=vi.fn().mockResolvedValue({rows:[]});
    query.mockResolvedValueOnce({}).mockResolvedValueOnce({rows:[{id:'mail',email:'student@example.com',title:'Round',session_id:'room',scheduled_at:new Date(),duration_seconds:60}]});
    const release=vi.fn();const transport={sendMail:vi.fn().mockRejectedValue(new Error('SMTP unavailable'))};
    const logger=vi.spyOn(console,'error').mockImplementation(()=>{});
    try {
      await new InvitationMailer({connect:async()=>({query,release})},{},transport).deliver();
      expect(query.mock.calls[2][0]).toContain("THEN 'FAILED' ELSE 'PENDING'");
      expect(query.mock.calls[2][0]).not.toContain("delivery_status='SENT'");
      expect(query).toHaveBeenCalledWith('COMMIT');
    } finally {logger.mockRestore();}
  });
});
