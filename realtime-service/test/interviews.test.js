import { describe, it, expect, vi } from 'vitest';
import * as Y from 'yjs';
import { admitted, editor, moderator, member, createSession } from '../src/interviews/policy.js';
import { applyDocument, InterviewStore } from '../src/interviews/store.js';
import { InterviewService } from '../src/interviews/service.js';

const live=()=>({id:'session',status:'LIVE',ends_at:new Date(Date.now()+60000),coding_enabled:true,owner_id:'owner',capacity:5});
const participant=()=>({user_id:'student',role:'PARTICIPANT',status:'ADMITTED',can_edit:true,enabled:true});

describe('interview access policy',()=>{
  it('never treats staff outside a session as participants',()=>expect(()=>member(live(),[], 'admin')).toThrow('not a participant'));
  it.each(['INVITED','WAITING','REMOVED'])('denies %s users editing and media',status=>{
    const p={...participant(),status};expect(()=>admitted(live(),p)).toThrow();expect(()=>editor(live(),p)).toThrow();
  });
  it('rejects expiry without waiting for background reconciliation',()=>expect(()=>admitted({...live(),ends_at:new Date(0)},participant())).toThrow());
  it('rejects editing when the moderator disables coding',()=>expect(()=>editor({...live(),coding_enabled:false},participant())).toThrow());
  it('rejects editing without an individual grant',()=>expect(()=>editor(live(),{...participant(),can_edit:false})).toThrow());
  it('does not let participants moderate',()=>expect(()=>moderator(participant())).toThrow());
  it('enforces 1:1 capacity and bounded durations',()=>{
    const input={title:'Round',kind:'INTERVIEW',capacity:3,durationSeconds:1800,scheduledAt:new Date().toISOString()};
    expect(createSession.safeParse(input).success).toBe(false);
    expect(createSession.safeParse({...input,capacity:2}).success).toBe(true);
    expect(createSession.safeParse({...input,kind:'GD',durationSeconds:0}).success).toBe(false);
  });
});
describe('durable Yjs collaboration',()=>{
  it('merges concurrent inserts and duplicate deliveries without losing either change',()=>{
    const initial=new Y.Doc();initial.getText('code').insert(0,'hello');
    const snapshot=Y.encodeStateAsUpdate(initial);
    const a=new Y.Doc(),b=new Y.Doc();Y.applyUpdate(a,snapshot);Y.applyUpdate(b,snapshot);
    a.getText('code').insert(5,' A');b.getText('code').insert(5,' B');
    const au=Y.encodeStateAsUpdate(a),bu=Y.encodeStateAsUpdate(b);
    const state=applyDocument(applyDocument(applyDocument(snapshot,au),bu),au);
    const reverse=applyDocument(applyDocument(snapshot,bu),au);
    const restored=new Y.Doc(),other=new Y.Doc();Y.applyUpdate(restored,state);Y.applyUpdate(other,reverse);
    expect(restored.getText('code').toString()).toBe(other.getText('code').toString());
    expect(restored.getText('code').toString()).toContain(' A');expect(restored.getText('code').toString()).toContain(' B');
    [initial,a,b,restored,other].forEach(d=>d.destroy());
  });
  it('rejects changes to permission metadata and oversized source',()=>{
    const doc=new Y.Doc();doc.getMap('permissions').set('canEdit',true);
    expect(()=>applyDocument(null,Y.encodeStateAsUpdate(doc))).toThrow('Only source');doc.destroy();
    const big=new Y.Doc();big.getText('code').insert(0,'x'.repeat(65537));
    expect(()=>applyDocument(null,Y.encodeStateAsUpdate(big))).toThrow();big.destroy();
  });
  it('rejects malformed updates',()=>expect(()=>applyDocument(null,new Uint8Array([255,255]))).toThrow());
});
function fixture(overrides={},people){
  const s={...live(),...overrides};const p={...participant(),user_id:'owner',role:'MODERATOR'};
  const participants=people||[p,participant()];const db={query:vi.fn().mockResolvedValue({rows:[]})};
  const store={transaction:async(id,userId,fn)=>fn({db,session:s,p,participants}),pool:{query:vi.fn()}};
  const media={startRecording:vi.fn().mockResolvedValue('EG_123'),stopRecording:vi.fn(),remove:vi.fn(),close:vi.fn(),permission:vi.fn()};
  return {service:new InterviewService(store,media,'http://core'),s,p,participants,db,media};
}
describe('moderation and recording',()=>{
  it('keeps language stable during a shared execution',async()=>{
    const f=fixture({execution_started_at:new Date()});
    await expect(f.service.change('session','owner',{action:'language',language:'JAVA'})).rejects.toThrow('current execution');
    expect(f.db.query).not.toHaveBeenCalled();
  });
  it('rejects duplicate execution before contacting the runner',async()=>{
    const f=fixture({execution_started_at:new Date()});
    await expect(f.service.run('session',{userId:'owner'},'token','')).rejects.toThrow('already in progress');
    expect(f.db.query).not.toHaveBeenCalled();
  });
  it('requires consent from every admitted participant before egress',async()=>{
    const f=fixture();await expect(f.service.change('session','owner',{action:'record-start'})).rejects.toThrow('Every admitted');
    expect(f.media.startRecording).not.toHaveBeenCalled();
  });
  it('starts actual egress only after unanimous consent',async()=>{
    const f=fixture();f.participants.forEach(p=>p.recording_consent=true);
    await f.service.change('session','owner',{action:'record-start'});expect(f.media.startRecording).toHaveBeenCalledWith('session');
  });
  it('stops recording before saving withdrawn consent',async()=>{
    const f=fixture({recording_id:'EG_123'});
    await f.service.change('session','owner',{action:'consent',consent:false});
    expect(f.media.stopRecording).toHaveBeenCalledWith('EG_123');
    expect(f.media.stopRecording.mock.invocationCallOrder[0]).toBeLessThan(f.db.query.mock.invocationCallOrder[0]);
  });
  it('does not silently withdraw consent if the recording service failed to stop',async()=>{
    const f=fixture({recording_id:'EG_123'});f.media.stopRecording.mockRejectedValue(new Error('unavailable'));
    await expect(f.service.change('session','owner',{action:'consent',consent:false})).rejects.toThrow();
    expect(f.db.query).not.toHaveBeenCalled();
  });
  it('blocks new admission while recording',async()=>{
    const f=fixture({recording_id:'EG_123'});f.participants[1].status='WAITING';
    await expect(f.service.change('session','owner',{action:'admit',userId:'student'})).rejects.toThrow('Stop recording');
  });
  it('revokes media before removing a participant',async()=>{
    const f=fixture();await f.service.change('session','owner',{action:'remove',userId:'student'});
    expect(f.media.remove).toHaveBeenCalledWith('session','student');
    expect(f.media.remove.mock.invocationCallOrder[0]).toBeLessThan(f.db.query.mock.invocationCallOrder[0]);
  });
  it('protects the owner from removal',async()=>{
    const f=fixture();await expect(f.service.change('session','owner',{action:'remove',userId:'owner'})).rejects.toThrow('owner');
  });
  it('revokes all issued participant tokens before early room termination',async()=>{
    const f=fixture();await f.service.change('session','owner',{action:'end'});
    expect(f.media.remove).toHaveBeenCalledWith('session','owner');
    expect(f.media.remove).toHaveBeenCalledWith('session','student');
    expect(f.media.remove.mock.invocationCallOrder[1]).toBeLessThan(f.media.close.mock.invocationCallOrder[0]);
  });
  it('does not allow a waiting moderator to change live session settings',async()=>{
    const f=fixture();f.p.status='WAITING';
    await expect(f.service.change('session','owner',{action:'coding',enabled:false})).rejects.toThrow('Moderator admission required');
    expect(f.db.query).not.toHaveBeenCalled();
  });
});
describe('store authorization',()=>{
  it('rolls back and releases the connection on forbidden membership',async()=>{
    const query=vi.fn().mockResolvedValueOnce({}).mockResolvedValueOnce({rows:[live()]}).mockResolvedValueOnce({rows:[]}).mockResolvedValue({});
    const release=vi.fn();const store=new InterviewStore({connect:async()=>({query,release})});
    await expect(store.transaction('session','outsider',vi.fn())).rejects.toThrow();
    expect(query).toHaveBeenCalledWith('ROLLBACK');expect(release).toHaveBeenCalled();
  });
});
describe('proctor event persistence',()=>{
  it('deduplicates repeated delivery by the client incident UUID and returns a server count',async()=>{
    const eventId='61616161-6161-4161-8161-616161616161';
    const event={id:'event',eventType:'ATTENTION_LOST',signals:['TAB_HIDDEN'],startedAt:new Date(),endedAt:null,durationMs:null,detail:{}};
    const db={query:vi.fn()
      .mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[event]}).mockResolvedValueOnce({rows:[{violationCount:1}]})
      .mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[event]}).mockResolvedValueOnce({rows:[{violationCount:1}]})};
    const p={...participant(),user_id:'student',full_name:'Student'};
    const store={transaction:async(_id,_user,fn)=>fn({db,session:live(),p})};
    const service=new InterviewService(store,{ready:false},'http://core');
    const input={eventId,eventType:'ATTENTION_LOST',phase:'begin',signals:['TAB_HIDDEN']};
    expect((await service.reportProctor('session','student',input)).violationCount).toBe(1);
    expect((await service.reportProctor('session','student',input)).violationCount).toBe(1);
    expect(db.query.mock.calls.filter(([sql])=>sql.includes('ON CONFLICT(session_id,user_id,client_event_id)'))).toHaveLength(2);
  });
  it('rejects non-admitted participants from sending monitoring events',async()=>{
    const db={query:vi.fn()};const p={...participant(),user_id:'student',status:'WAITING',full_name:'Student'};
    const service=new InterviewService({transaction:async(_id,_user,fn)=>fn({db,session:live(),p})},{ready:false},'http://core');
    await expect(service.reportProctor('session','student',{eventId:'61616161-6161-4161-8161-616161616161',eventType:'ATTENTION_LOST',phase:'begin',signals:[]})).rejects.toThrow('admitted students');
    expect(db.query).not.toHaveBeenCalled();
  });
  it('does not expose proctor history to a waiting staff moderator',async()=>{
    const session={id:'session',status:'LIVE',ends_at:new Date(Date.now()+60000),kind:'INTERVIEW'};
    const p={user_id:'host',role:'MODERATOR',status:'WAITING',enabled:true,full_name:'Host'};
    const query=vi.fn().mockResolvedValueOnce({}).mockResolvedValueOnce({rows:[session]}).mockResolvedValueOnce({rows:[p]}).mockResolvedValue({rows:[]});
    const release=vi.fn();const store=new InterviewStore({connect:async()=>({query,release})});
    await store.snapshot('session','host');
    expect(query.mock.calls.some(([sql])=>sql.includes('interview_proctor_events'))).toBe(false);
    expect(release).toHaveBeenCalled();
  });
});
