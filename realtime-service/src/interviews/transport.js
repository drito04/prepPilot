import express from 'express';
import { z } from 'zod';
import { authenticate, AuthError } from '../auth/jwt.js';
import { command, createSession, ensure, uuid } from './policy.js';

export function failure(error) {
  if (!(error instanceof z.ZodError) && !(error instanceof AuthError) && !error.status) {
    console.error('Interview operation failed', { code: error.code || error.name || 'UNKNOWN' });
  }
  return { status: error instanceof z.ZodError ? 400 : error instanceof AuthError ? 401 : error.status || 503,
    message: error instanceof z.ZodError ? 'Invalid request fields' : error instanceof AuthError ? 'Authentication required' : error.status ? error.message : 'Interview service unavailable' };
}
// Revalidate the account against core in BOTH auth modes; never trust a client role or name.
export async function identity(token, config) {
  const user = await authenticate(token, config);
  const response = await fetch(new URL('/api/me', config.coreOrigin), {
    headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(8000),redirect:'error'});
  ensure(response.ok, response.status===401||response.status===403?401:503, 'Authentication unavailable or expired');
  const me = await response.json();
  ensure(me.id === user.userId,401,'Identity mismatch');
  return {...user,role:me.role,name:me.fullName};
}
export function interviewRouter(service, config, broadcast, redis) {
  const router = express.Router();
  router.use(express.json({limit:'150kb'}));
  router.use(async(req,res,next)=> {
    try {
      req.token = (req.get('authorization')||'').replace(/^Bearer /,'');
      ensure(req.token,401,'Authentication required');
      req.user = await identity(req.token,config);
      if (redis) {
        const key=`interview:rate:${req.user.userId}:${Math.floor(Date.now()/60000)}`;
        const count=await redis.incr(key);
        if(count===1) await redis.expire(key,65);
        ensure(count<=180,429,'Too many requests; retry shortly');
      }
      next();
    } catch(e) { const f=failure(e); res.status(f.status).json(f); }
  });
  router.get('/', async(req,res)=>res.json(await service.list(req.user.userId)));
  router.post('/',async(req,res)=>res.status(201).json(await service.create(req.user,createSession.parse(req.body))));
  router.param('id',(req,res,next,value)=> { try {uuid.parse(value);next();} catch {res.status(400).json({message:'Invalid session ID'});} });
  router.get('/:id',async(req,res)=>res.json(await service.store.snapshot(req.params.id,req.user.userId)));
  router.post('/:id/join',async(req,res)=> {
    await service.join(req.params.id,req.user.userId); broadcast(req.params.id);
    res.json(await service.store.snapshot(req.params.id,req.user.userId));
  });
  router.post('/:id/commands',async(req,res)=> {
    const parsed=command.parse(req.body);
    await service.change(req.params.id,req.user.userId,parsed);
    if(parsed.action==='warning') broadcast(req.params.id,{kind:'warning',targetUserId:parsed.userId,message:parsed.message});
    broadcast(req.params.id); res.json({ok:true});
  });
  router.post('/:id/proctor-events',async(req,res)=> {
    const payload=z.object({eventId:uuid,eventType:z.enum(['ATTENTION_LOST','CONNECTION_INTERRUPTED','NAVIGATION_ATTEMPT','LEAVE_REQUEST']),
      phase:z.enum(['begin','update','end','instant']),signals:z.array(z.enum(['TAB_HIDDEN','WINDOW_BLUR','FULLSCREEN_EXIT','NAVIGATION_ATTEMPT'])).max(4),
      durationMs:z.number().int().min(0).max(3600000).optional()}).parse(req.body);
    const event=await service.reportProctor(req.params.id,req.user.userId,payload);
    broadcast(req.params.id,{kind:'proctor',event});
    res.status(202).json(event);
  });
  router.post('/:id/media',async(req,res)=>res.json(await service.mediaToken(req.params.id,req.user)));
  router.post('/:id/run',async(req,res)=> {
    const {stdin} = z.object({stdin:z.string().max(65536)}).parse(req.body);
    try {
      const result=await service.run(req.params.id,req.user,req.token,stdin,()=>broadcast(req.params.id));
      res.json(result);
    } finally { broadcast(req.params.id); }
  });
  router.use((err,req,res,next)=> { // eslint-disable-line no-unused-vars
    const f=failure(err);res.status(f.status).json(f);
  });
  return router;
}
export function interviewSockets(io,service,config,redis) {
  const nsp=io.of('/interviews');
  nsp.use(async(socket,next)=> {
    try {
      const token=socket.handshake.auth?.token;
      ensure(typeof token==='string',401,'Authentication required');
      socket.data.user=await identity(token,config);next();
    } catch {next(new Error('Authentication required'));}
  });
  const notify=(id,activity)=> {
    nsp.to(`session:${id}`).emit('session:changed');
    if(activity?.kind==='proctor') nsp.to(`moderators:${id}`).emit('proctor:event',activity.event);
    if(activity?.kind==='warning') nsp.to(`participant:${id}:${activity.targetUserId}`).emit('proctor:warning',{message:activity.message,issuedAt:new Date().toISOString()});
  };
  nsp.on('connection',socket=> {
    const user=socket.data.user;
    const expiry=setTimeout(()=>socket.disconnect(true),Math.min(2147483647,Math.max(0,user.exp*1000-Date.now())));
    socket.on('disconnect',()=>clearTimeout(expiry));
    let windowStart=Date.now(),count=0;
    const handler=(event,fn)=>socket.on(event,async(payload,ack)=> {
      if(typeof ack!=='function') return;
      try {
        ensure(Date.now()<user.exp*1000,401,'Authentication expired');
        if(Date.now()-windowStart>10000){windowStart=Date.now();count=0;}
        ensure(++count<=200,429,'Too many realtime requests');
        if(redis) {
          const key=`interview:socket-rate:${user.userId}:${Math.floor(Date.now()/10000)}`;
          const globalCount=await redis.incr(key);if(globalCount===1)await redis.expire(key,15);
          ensure(globalCount<=400,429,'Too many realtime requests');
        }
        ack({ok:true,data:await fn(payload)});
      }catch(e){ack({ok:false,...failure(e)});}
    });
    handler('session:join',async payload=> {
      const id=uuid.parse(payload?.id);
      await service.join(id,user.userId);
      for(const room of socket.rooms) if(room.startsWith('session:')||room.startsWith('moderators:')||room.startsWith('participant:')) await socket.leave(room);
      const snapshot=await service.store.snapshot(id,user.userId);
      await socket.join(`session:${id}`);
      const own=snapshot.participants.find(p=>p.userId===user.userId);
      if(own?.role==='MODERATOR'&&own.status==='ADMITTED') await socket.join(`moderators:${id}`);
      await socket.join(`participant:${id}:${user.userId}`);socket.data.sessionId=id;notify(id);
      return snapshot;
    });
    handler('code:update',async payload=> {
      const {id,update}=z.object({id:uuid,update:z.string().max(180000)}).parse(payload);
      ensure(socket.data.sessionId===id,403,'Join this session first');
      const data=await service.update(id,user.userId,Buffer.from(update,'base64'));
      // Only invalidations are broadcast: a removed/waiting socket never receives source or chat.
      notify(id);return data;
    });
    handler('chat:send',async payload=> {
      const {id,body}=z.object({id:uuid,body:z.string().trim().min(1).max(2000)}).parse(payload);
      ensure(socket.data.sessionId===id,403,'Join this session first');
      await service.chat(id,user.userId,body);notify(id);return {ok:true};
    });
    handler('proctor:report',async payload=> {
      const input=z.object({id:uuid,eventId:uuid,eventType:z.enum(['ATTENTION_LOST','CONNECTION_INTERRUPTED','NAVIGATION_ATTEMPT','LEAVE_REQUEST']),
        phase:z.enum(['begin','update','end','instant']),signals:z.array(z.enum(['TAB_HIDDEN','WINDOW_BLUR','FULLSCREEN_EXIT','NAVIGATION_ATTEMPT'])).max(4),
        durationMs:z.number().int().min(0).max(3600000).optional()}).parse(payload);
      ensure(socket.data.sessionId===input.id,403,'Join this session first');
      const {id,...eventPayload}=input;
      const event=await service.reportProctor(id,user.userId,eventPayload);
      notify(id,{kind:'proctor',event});return event;
    });
    handler('session:sync',async payload=> {
      const id=uuid.parse(payload?.id);
      return service.store.snapshot(id,user.userId);
    });
  });
  return notify;
}

// Reconcile deadlines and media leases even when every browser has disconnected.
export async function reconcile(service,notify) {
  const {rows}=await service.store.pool.query(`SELECT id FROM interview_sessions WHERE status='LIVE'
    OR (status='ENDED' AND ended_at>now()-interval '5 minutes')`);
  for(const {id} of rows) {
    try {
    await service.store.transaction(id,null,async({db,session:s,participants})=> {
      if(s.status==='ENDED'){await service.media.close(id);return;}
      if(new Date(s.ends_at).getTime()<=Date.now()) {
        if(s.recording_id) await service.media.stopRecording(s.recording_id);
        await service.media.close(id);
        await db.query(`UPDATE interview_sessions SET status='ENDED',ended_at=now(),coding_enabled=false,recording_id=NULL,recording_status=CASE WHEN recording_id IS NULL THEN recording_status ELSE 'STOPPED' END WHERE id=$1`,[id]);
        notify(id);return;
      }
      if(!service.media.ready) return;
      const recordings=await service.media.recordings(id);
      for(const r of recordings) {
        if(r.egressId!==s.recording_id && r.status<2) await service.media.stopRecording(r.egressId);
        if(r.egressId===s.recording_id) {
          const status=r.status===0?'STARTING':r.status===1?'RECORDING':r.status<=3?'STOPPED':'FAILED';
          if(status!==s.recording_status) {
            await db.query('UPDATE interview_sessions SET recording_status=$2,recording_id=$3 WHERE id=$1',
              [id,status,r.status>=2?null:r.egressId]);
            if(r.status>=2)s.recording_id=null;
            notify(id);
          }
        }
      }
      const connected=await service.media.participants(id);
      for(const peer of connected) {
        // LiveKit's egress worker is a server-managed participant.
        if(peer.kind===2) continue;
        const p=participants.find(v=>v.user_id===peer.identity);
        const valid=p && p.enabled && p.status==='ADMITTED' && p.media_expires_at && new Date(p.media_expires_at).getTime()>Date.now();
        if(!valid) {
          if(s.recording_id) {
            await service.media.stopRecording(s.recording_id);
            await db.query(`UPDATE interview_sessions SET recording_id=NULL,recording_status='STOPPED' WHERE id=$1`,[id]);
            s.recording_id=null;
          }
          await service.media.remove(id,peer.identity);
        }
      }
    });
    } catch { console.error(`Interview reconciliation failed for session ${id}`); }
  }
}
