import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { io, type Socket } from 'socket.io-client';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import { LiveKitRoom, LayoutContextProvider, GridLayout, ParticipantTile, RoomAudioRenderer, ControlBar, useTracks, useConnectionState } from '@livekit/components-react';
import { Track } from 'livekit-client';
import '@livekit/components-styles';
import { getAuthToken } from '../api/client';
import { interviews, type InterviewSession } from '../api/interviews';
import { useAuth } from '../auth/useAuth';
import { SolutionEditor } from '../components/SolutionEditor';
import { homePathFor } from '../auth/roles';
import { clearActiveInterview, saveActiveInterview } from '../lib/interviewGuard';
import './interviews.css';

type Ack<T>={ok:boolean;data:T;message?:string;status?:number};
function emit<T>(socket:Socket,event:string,payload:unknown):Promise<T>{
  return new Promise((resolve,reject)=>socket.timeout(12000).emit(event,payload,(err:Error|null,result:Ack<T>)=>{
    if(err||!result?.ok){const failure=new Error(result?.message||'Connection interrupted. Reconnect and retry.') as Error&{status?:number};failure.status=result?.status;reject(failure);}else resolve(result.data);
  }));
}
function encode(bytes:Uint8Array){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
function decode(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function Connection(){const state=useConnectionState();return <p role="status" className="p-2 text-sm">Media: {state}</p>;}
function MediaStage({canPublish}:{canPublish:boolean}){
  const tracks=useTracks([{source:Track.Source.Camera,withPlaceholder:true},{source:Track.Source.ScreenShare,withPlaceholder:false}]);
  return <LayoutContextProvider><div className="interview-tiles"><GridLayout tracks={tracks}><ParticipantTile/></GridLayout></div>
    <ControlBar controls={{chat:false,settings:true,microphone:canPublish,camera:canPublish}}/><RoomAudioRenderer/></LayoutContextProvider>;
}

export function InterviewRoomPage(){
  const {id=''}=useParams();const {user}=useAuth();const navigate=useNavigate();
  const student=user?.role==='STUDENT';
  const roomRoot=useRef<HTMLElement|null>(null);
  const [session,setSession]=useState<InterviewSession|null>(null);
  const [doc,setDoc]=useState(()=>new Y.Doc());const [code,setCode]=useState('');
  const socket=useRef<Socket|null>(null);const documentRef=useRef(doc);
  const pending=useRef<Promise<unknown>>(Promise.resolve());
  const [connected,setConnected]=useState(false);const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [media,setMedia]=useState<{token:string;url:string}|null>(null);
  const [busy,setBusy]=useState(false);const [stdin,setStdin]=useState('');
  const running=useRef(false);
  const [executing,setExecuting]=useState(false);
  const [now,setNow]=useState(()=>Date.now());const offset=useRef(0);
  const [fullscreenReady,setFullscreenReady]=useState(false);const [isFullscreen,setIsFullscreen]=useState(false);
  const [monitorWarning,setMonitorWarning]=useState('');const [proctorWarning,setProctorWarning]=useState('');
  const [leaveRequested,setLeaveRequested]=useState(false);
  const attention=useRef<{id:string,started:number,signals:Set<string>}|null>(null);
  const connectionIncident=useRef<{id:string,started:number}|null>(null);
  const pendingProctor=useRef<Array<Record<string,unknown>>>([]);
  const suppressFullscreenEvent=useRef(false);
  const me=session?.participants.find(p=>p.userId===user?.id);
  const moderator=me?.role==='MODERATOR';
  const recording=session?.recordingStatus==='RECORDING'||session?.recordingStatus==='STARTING';
  const live=session?.status==='LIVE'&&!!session.endsAt&&new Date(session.endsAt).getTime()>now;
  const canEdit=Boolean(connected&&live&&session?.codingEnabled&&me?.canEdit&&me.status==='ADMITTED');
  const showCode=Boolean(session?.codingEnabled||(session?.status==='ENDED'&&session.document));
  const accept=useCallback((s:InterviewSession)=>{
    offset.current=new Date(s.serverTime).getTime()-Date.now();setSession(s);
    if(s.document)Y.applyUpdate(documentRef.current,decode(s.document),'server');
    const warning=s.proctorWarnings?.[0]?.message;if(warning)setProctorWarning(warning);
    if(s.status==='ENDED'||s.participants.find(p=>p.userId===user?.id)?.status!=='ADMITTED')setMedia(null);
  },[user?.id]);
  const reportProctor=useCallback(async(payload:Record<string,unknown>)=>{
    try{await interviews.proctorEvent(id,payload);}catch{pendingProctor.current.push(payload);}
  },[id]);
  useEffect(()=>{
    if(!student)return;
    const entered=()=>setIsFullscreen(document.fullscreenElement===roomRoot.current);
    document.addEventListener('fullscreenchange',entered);entered();
    return()=>document.removeEventListener('fullscreenchange',entered);
  },[student]);
  useEffect(()=>{
    if(student&&!fullscreenReady)return;
    let active=true;let syncBusy=false;let syncAgain=false;
    let refreshTimer:ReturnType<typeof setTimeout>|undefined;
    const client=io('/interviews',{autoConnect:false,transports:['websocket'],auth:(cb:(data:{token:string|null})=>void)=>{void getAuthToken().then(token=>cb({token})).catch(()=>cb({token:null}));}});
    socket.current=client;
    const sync=async()=>{
      if(syncBusy){syncAgain=true;return;}syncBusy=true;
      try{do{syncAgain=false;const state=await emit<InterviewSession>(client,'session:sync',{id});if(active){accept(state);setConnected(true);}}while(syncAgain&&active);}
      catch(e){if(active){setError((e as Error).message);setMedia(null);setConnected(false);}}finally{syncBusy=false;}
    };
    client.on('connect',()=>{void emit<InterviewSession>(client,'session:join',{id}).then(async s=>{if(active){
      const fresh=new Y.Doc();if(s.document)Y.applyUpdate(fresh,decode(s.document),'server');
      documentRef.current=fresh;setDoc(fresh);setCode(fresh.getText('code').toString());
      accept(s);setConnected(true);setError('');
      const queued=pendingProctor.current.splice(0);
      for(let index=0;index<queued.length;index++){
        try{await interviews.proctorEvent(id,queued[index]);}
        catch{pendingProctor.current.unshift(...queued.slice(index));break;}
      }
      if(connectionIncident.current){const incident=connectionIncident.current;connectionIncident.current=null;
        await reportProctor({eventId:incident.id,eventType:'CONNECTION_INTERRUPTED',phase:'begin',signals:[]});
        await reportProctor({eventId:incident.id,eventType:'CONNECTION_INTERRUPTED',phase:'end',signals:[],durationMs:Math.min(3600000,Math.max(0,Date.now()-incident.started))});
        sessionStorage.removeItem(`pp-connection-${id}`);}
    }}).catch((e:Error&{status?:number})=>{if(active){setError(e.message);if(student&&[403,404,409].includes(e.status??0))clearActiveInterview();}});});
    client.on('session:changed',()=>{if(!refreshTimer)refreshTimer=setTimeout(()=>{refreshTimer=undefined;void sync();},150);});
    client.on('disconnect',(reason:string)=>{setConnected(false);if(student&&live&&!connectionIncident.current){
      connectionIncident.current={id:crypto.randomUUID(),started:Date.now()};
      sessionStorage.setItem(`pp-connection-${id}`,JSON.stringify(connectionIncident.current));}
      if(reason==='io server disconnect'){setMedia(null);client.connect();}});
    client.on('connect_error',(e:Error)=>{setError(e.message);setConnected(false);});
    client.on('proctor:warning',(warning:{message:string})=>setProctorWarning(warning.message));
    client.on('proctor:event',()=>{void sync();});
    client.connect();const polling=setInterval(()=>{if(client.connected)void sync();},5000);
    return()=>{active=false;clearInterval(polling);clearTimeout(refreshTimer);client.removeAllListeners();client.disconnect();socket.current=null;};
  },[id,accept,attempt,student,fullscreenReady,live,reportProctor]);
  useEffect(()=>{
    if(!student||!live||me?.status!=='ADMITTED')return;
    try{
      if(!attention.current){const saved=JSON.parse(sessionStorage.getItem(`pp-attention-${id}`)||'null') as {id:string;started:number;signals:string[]}|null;
        if(saved)attention.current={id:saved.id,started:saved.started,signals:new Set(saved.signals)};}
      if(!connectionIncident.current){const saved=JSON.parse(sessionStorage.getItem(`pp-connection-${id}`)||'null') as {id:string;started:number}|null;if(saved)connectionIncident.current=saved;}
    }catch{/* Invalid local incident state is ignored; server session state remains authoritative. */}
    if(session?.endsAt)saveActiveInterview(id,session.endsAt);
    const startAttention=(signal:string)=>{
      let incident=attention.current;
      if(!incident){incident={id:crypto.randomUUID(),started:Date.now(),signals:new Set()};attention.current=incident;
        incident.signals.add(signal);void reportProctor({eventId:incident.id,eventType:'ATTENTION_LOST',phase:'begin',signals:[...incident.signals]});}
      else if(!incident.signals.has(signal)){incident.signals.add(signal);void reportProctor({eventId:incident.id,eventType:'ATTENTION_LOST',phase:'update',signals:[...incident.signals]});}
      sessionStorage.setItem(`pp-attention-${id}`,JSON.stringify({id:incident.id,started:incident.started,signals:[...incident.signals]}));
      if(signal==='FULLSCREEN_EXIT')setMonitorWarning('Full screen ended. Return to full screen to continue.');
      else setMonitorWarning('Interview monitoring detected a focus change. Return to the interview.');
    };
    const resolveAttention=()=>{
      const incident=attention.current;
      if(!incident||document.hidden||!document.hasFocus()||document.fullscreenElement!==roomRoot.current)return;
      attention.current=null;setMonitorWarning('');
      sessionStorage.removeItem(`pp-attention-${id}`);
      void reportProctor({eventId:incident.id,eventType:'ATTENTION_LOST',phase:'end',signals:[...incident.signals],durationMs:Math.min(3600000,Math.max(0,Date.now()-incident.started))});
    };
    const visibility=()=>document.hidden?startAttention('TAB_HIDDEN'):resolveAttention();
    const blur=()=>startAttention('WINDOW_BLUR');
    const focus=()=>resolveAttention();
    const fullscreen=()=>{
      const entered=document.fullscreenElement===roomRoot.current;setIsFullscreen(entered);
      if(!entered&&!suppressFullscreenEvent.current)startAttention('FULLSCREEN_EXIT');
      if(entered)resolveAttention();
    };
    const navigation=()=>startAttention('NAVIGATION_ATTEMPT');
    const beforeUnload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',blur);
    window.addEventListener('focus',focus);document.addEventListener('fullscreenchange',fullscreen);
    window.addEventListener('preppilot:interview-navigation-attempt',navigation);window.addEventListener('beforeunload',beforeUnload);
    resolveAttention();
    return()=>{
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',blur);
      window.removeEventListener('focus',focus);document.removeEventListener('fullscreenchange',fullscreen);
      window.removeEventListener('preppilot:interview-navigation-attempt',navigation);window.removeEventListener('beforeunload',beforeUnload);
    };
  },[student,live,me?.status,id,reportProctor,session?.endsAt]);
  useEffect(()=>{
    if(student&&(session?.status==='ENDED'||me?.status==='REMOVED'))clearActiveInterview();
  },[student,session?.status,me?.status]);
  useEffect(()=>{
    documentRef.current=doc;
    const text=doc.getText('code');const observe=()=>setCode(text.toString());
    text.observe(observe);
    const update=(bytes:Uint8Array,origin:unknown)=>{
      if(origin==='server')return;
      const client=socket.current;
      if(!client?.connected){setError('Disconnected. Rejoin before editing.');return;}
      pending.current=pending.current.then(()=>emit<string>(client,'code:update',{id,update:encode(bytes)})).catch(async e=>{
        setError(e.message);
        // Discard rejected local CRDT state: never resurrect edits made without permission.
        try{const state=await interviews.get(id);const fresh=new Y.Doc();if(state.document)Y.applyUpdate(fresh,decode(state.document),'server');
          documentRef.current=fresh;setDoc(fresh);setCode(fresh.getText('code').toString());setSession(state);
        }catch{setMedia(null);}
      });
    };
    doc.on('update',update);return()=>{text.unobserve(observe);doc.off('update',update);};
  },[doc,id]);
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()+offset.current),1000);return()=>clearInterval(t);},[]);
  useEffect(()=>{if(session?.endsAt){const t=setTimeout(()=>setMedia(null),Math.max(0,new Date(session.endsAt).getTime()-Date.now()-offset.current));return()=>clearTimeout(t);}},[session?.endsAt]);
  async function action(body:unknown){setError('');setBusy(true);try{await interviews.command(id,body);accept(await interviews.get(id));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function runCode(){
    if(running.current||!canEdit)return;
    running.current=true;
    setExecuting(true);
    setBusy(true);setError('');
    try{await pending.current;await interviews.run(id,stdin);accept(await interviews.get(id));}
    catch(e){setError((e as Error).message);}finally{running.current=false;setExecuting(false);setBusy(false);}
  }
  function issueWarning(userId:string,name:string){const message=window.prompt(`Send a proctoring warning to ${name}`)?.trim();if(message)void action({action:'warning',userId,message});}
  async function enterFullscreen(){
    try{if(!roomRoot.current?.requestFullscreen)throw new Error('This browser does not support the required full-screen mode.');
      await roomRoot.current.requestFullscreen();setFullscreenReady(true);setIsFullscreen(true);setError('');}
    catch(e){setError((e as Error).message||'Allow full-screen mode to join the interview.');}
  }
  async function requestLeave(){
    await reportProctor({eventId:crypto.randomUUID(),eventType:'LEAVE_REQUEST',phase:'instant',signals:[]});
    setLeaveRequested(true);
  }
  function emergencyExit(){
    if(!window.confirm('Leave this interview now? The interviewer will be notified.'))return;
    suppressFullscreenEvent.current=true;clearActiveInterview();sessionStorage.removeItem(`pp-attention-${id}`);sessionStorage.removeItem(`pp-connection-${id}`);setMedia(null);
    if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
    navigate(homePathFor(user?.role??'STUDENT'),{replace:true});
  }
  const seconds=session?.endsAt?Math.max(0,Math.ceil((new Date(session.endsAt).getTime()-now)/1000)):null;
  if(student&&!fullscreenReady)return <main ref={roomRoot} className="interview-entry">
    <section className="interview-entry-card"><p className="interview-kicker">PrepPilot secure session</p>
      <h1>Before you join</h1><p>We monitor tab visibility, window focus, full-screen exits, navigation attempts and connection interruptions. The interviewer can see these events and their duration. Monitoring events are recorded for the interview report and are not automatically treated as cheating.</p>
      {error&&<p role="alert" className="interview-warning">{error}</p>}
      <button className="interview-join-button" onClick={()=>void enterFullscreen()}>Enter full screen and continue</button>
      <p className="interview-entry-footnote">Use the interview controls to request to leave. Full-screen mode is required to enter the room.</p>
    </section>
  </main>;
  if(!session)return <main ref={roomRoot} className="interview-entry"><section className="interview-entry-card"><h1>{error?'Unable to join interview':'Joining waiting room…'}</h1>{error&&<><p role="alert">{error}</p><button onClick={()=>{setError('');setAttempt(v=>v+1);}}>Try again</button></>}</section></main>;
  return <main ref={roomRoot} tabIndex={-1} className={`interview-room interview-room--${session.kind.toLowerCase()} space-y-5`}>
    <header className="interview-room-header"><div className="interview-room-brand"><span className="interview-room-mark" aria-hidden="true">◉</span>
      <div><p>{session.kind==='GD'?'PrepPilot / Group Discussion':'PrepPilot Interview'}</p>{session.kind==='INTERVIEW'&&<h1>{session.title}</h1>}</div></div>
      <div className="interview-room-status"><span className={`interview-state interview-state--${session.status==='LIVE'&&!live?'ended':session.status.toLowerCase()}`}>{live?'Live':session.status==='LIVE'?'Time expired':session.status}</span>
        <p role="status">{connected?'Connected':'Reconnecting…'}</p>
        {seconds!==null&&<p className="interview-countdown" aria-label="Time remaining">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} remaining</p>}</div></header>
    {session.kind==='GD'&&<div className="interview-topic"><span>Discussion topic</span><strong>{session.title}</strong></div>}
    {error&&<p role="alert" className="rounded border border-red-500 p-3 text-red-500">{error}</p>}
    {student&&monitorWarning&&<div className="interview-proctor-alert" role="alert"><div><strong>Full-screen interview reminder</strong><p>{monitorWarning}</p></div>
      <button onClick={()=>{if(!isFullscreen)void enterFullscreen();else roomRoot.current?.focus();}}>Return to full screen</button></div>}
    {student&&proctorWarning&&<div className="interview-proctor-alert" role="status"><div><strong>Interviewer message</strong><p>{proctorWarning}</p></div>
      <button onClick={()=>setProctorWarning('')}>Dismiss</button></div>}
    {recording&&<p role="status" className="rounded border border-red-500 p-3">● {session.recordingStatus==='STARTING'?'Recording is starting':'Recording this session'} with participant consent.</p>}
    {session.recordingStatus==='FAILED'&&<p role="alert" className="text-red-500">Recording failed. Ask the moderator to check the LiveKit Egress job and storage settings.</p>}
    {moderator&&<div className="interview-session-actions flex flex-wrap gap-2">
      {session.status==='SCHEDULED'&&<button disabled={busy} onClick={()=>void action({action:'start'})}>Start session</button>}
      {live&&<><button disabled={busy} onClick={()=>void action({action:'coding',enabled:!session.codingEnabled})}>{session.codingEnabled?'Disable':'Enable'} coding editor</button>
        <button disabled={busy} onClick={()=>void action({action:recording?'record-stop':'record-start'})}>{recording?'Stop recording':'Start consented recording'}</button></>}
      {session.status!=='ENDED'&&<button className="interview-danger" disabled={busy} onClick={()=>{if(window.confirm('End this session for everyone?'))void action({action:'end'});}}>End session</button>}
    </div>}
    {me?.status!=='ADMITTED'&&session.status!=='ENDED'&&<div className="interview-waiting"><h2>You’re in the waiting room</h2><p>Your moderator will admit you when the round is ready. Camera and microphone are off.</p></div>}
    {session.status==='ENDED'&&<div className="interview-waiting" role="status"><h2>This session has ended</h2><p>Editing, execution and media are closed. You can review the saved workspace.</p></div>}
    {me?.status==='ADMITTED'&&live&&<>
      <div className="interview-joinbar"><button className="interview-join-button" disabled={busy||!connected} onClick={async()=>{if(media){setMedia(null);return;}setError('');try{setMedia(await interviews.media(id));}catch(e){setError((e as Error).message);}}}>{media?'Leave media call':'Join voice & video'}</button>
        <label className="flex items-center gap-2"><input type="checkbox" checked={me.recordingConsent} disabled={busy} onChange={e=>void action({action:'consent',consent:e.target.checked})}/>
          I consent to recording this session. Withdrawing stops recording.</label></div>
      {student&&<div className="interview-leave-controls"><button disabled={busy} onClick={()=>void requestLeave()}>{leaveRequested?'Leave request sent':'Request to leave'}</button>
        {leaveRequested&&<button className="interview-emergency-exit" onClick={emergencyExit}>Emergency exit</button>}</div>}
    </>}
    <div className="interview-layout">
      <div className="interview-media-panel">
        {media&&me?.status==='ADMITTED'&&live?<LiveKitRoom token={media.token} serverUrl={media.url} connect audio={me.canPublish} video={me.canPublish}
          onDisconnected={()=>setMedia(null)} onError={(e:Error)=>setError(e.message)} data-lk-theme="default" className="interview-media">
          <Connection/><MediaStage canPublish={me.canPublish}/>
        </LiveKitRoom>:<div className="interview-media-placeholder"><span aria-hidden="true">◉</span><strong>{live?'Camera and microphone are off':'Your live room'}</strong>
          <p>{session.status==='ENDED'?'The media call is closed.':live?'Join voice & video to connect with the other participants.':'The moderator will start the session shortly.'}</p></div>}
      </div>
        {!showCode&&me?.status==='ADMITTED'&&<section className="interview-code-panel interview-code-empty"><h2>Shared coding workspace</h2><p>{session.status==='ENDED'?'Coding is closed for this session.':moderator?'Start the session and enable coding to open the collaborative editor.':'Your interviewer will open the coding workspace when the round is ready.'}</p></section>}
        {showCode&&me?.status==='ADMITTED'&&<div className="interview-code-panel overflow-hidden rounded-xl border border-slate-300">
          <div className="flex items-center justify-between gap-2 p-3"><h2 className="font-semibold">Shared coding workspace</h2>
            <select aria-label="Shared language" value={session.language} disabled={!moderator||!canEdit||busy||session.executionRunning} onChange={e=>{const language=e.target.value;if(!code.trim()||window.confirm('Change language for everyone? The shared source will be kept. Update it for the selected language before running.'))void action({action:'language',language});}}>
              <option value="PYTHON">Python</option><option value="JAVA">Java</option><option value="CPP">C++</option></select>
            <button disabled={!canEdit||busy||session.executionRunning} onClick={()=>void runCode()}>{executing||session.executionRunning?'Running…':'Run code'}</button></div>
          <SolutionEditor theme={session.kind==='INTERVIEW'?'light':'dark'} key={`${doc.guid}-${session.language}`} onReady={instance=>{
            const model=instance.getModel();if(!model)return;
            const binding=new MonacoBinding(doc.getText('code'),model,new Set([instance]));return()=>binding.destroy();
          }} code={code} label="Collaborative code"
            language={session.language==='PYTHON'?'python':session.language==='JAVA'?'java':'cpp'} disabled={!canEdit}
            onChange={value=>{if(!canEdit)return;const text=doc.getText('code');if(value===text.toString())return;
              // Accessible fallback applies a minimal text diff; Monaco uses its native Yjs binding.
              let start=0;const old=text.toString();while(start<old.length&&start<value.length&&old[start]===value[start])start++;
              let end=0;while(end<old.length-start&&end<value.length-start&&old[old.length-1-end]===value[value.length-1-end])end++;
              doc.transact(()=>{text.delete(start,old.length-start-end);text.insert(start,value.slice(start,value.length-end));});}}/>
          <div className="space-y-3 p-3"><label className="block">Standard input<textarea aria-label="Standard input" className="mt-1 block w-full rounded border p-2 font-mono" value={stdin} maxLength={65536} onChange={e=>setStdin(e.target.value)}/></label>

            {!canEdit&&<p className="text-sm text-slate-500">{student?'Read-only. The interviewer controls your editing permission.':'Editor is currently read-only until editing permission is granted.'}</p>}
            {session.execution&&<div><h3 className="font-semibold">Execution output</h3><p className="text-sm">{session.execution.language} · Exit {session.execution.code??'—'} · {session.execution.status||'Completed'} · {session.execution.runtimeMs??'—'} ms</p>
              <pre aria-label="Shared execution output" className="max-h-72 overflow-auto whitespace-pre-wrap rounded bg-slate-950 p-3 text-slate-100">{session.execution.stdout||'(no standard output)'}</pre>
              {session.execution.stderr&&<><h3>Standard error / compiler diagnostics</h3><pre aria-label="Shared execution errors" className="interview-execution-error">{session.execution.stderr}</pre></>}
              <details><summary>Executed source and input · {new Date(session.execution.executedAt).toLocaleTimeString()}</summary>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{session.execution.sourceCode}</pre><pre className="max-h-24 overflow-auto">{session.execution.stdin}</pre></details></div>}
          </div>
        </div>}
      <div className="interview-content">
        {me?.status==='ADMITTED'&&<section className="interview-questions-panel">
          <div><h2>Interview questions</h2><p>{session.questions.length?'Questions from your interviewer':'No questions assigned yet.'}</p></div>
          {moderator&&session.status!=='ENDED'&&<form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const prompt=String(new FormData(form).get('prompt')||'');void action({action:'question:add',prompt}).then(()=>form.reset());}}>
            <label>Add a question<textarea name="prompt" required maxLength={4000} rows={3} placeholder="Write a question for the participant"/></label><button disabled={busy}>Assign question</button>
          </form>}
          {session.questions.map((question,index)=><article key={question.id}><span>Question {index+1}</span><p>{question.prompt}</p></article>)}
        </section>}
        {me?.status==='ADMITTED'&&<div className="interview-chat-panel rounded-xl border border-slate-300 p-4"><h2 className="font-semibold">Session chat</h2>
          <div className="my-3 max-h-64 space-y-3 overflow-y-auto" role="log" aria-live="polite">{session.chat.map(m=><div key={m.id}><p className="text-xs text-slate-500">{m.name} · {new Date(m.createdAt).toLocaleTimeString()}</p><p className="break-words whitespace-pre-wrap">{m.body}</p></div>)}</div>
          <form className="flex gap-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const body=String(new FormData(form).get('message'));try{if(socket.current)await emit(socket.current,'chat:send',{id,body});form.reset();}catch(e){setError((e as Error).message);}}}>
            <input className="min-w-0 flex-1 rounded border p-2" name="message" aria-label="Chat message" required maxLength={2000} disabled={!live||!connected}/><button disabled={!live||!connected}>Send</button></form>
        </div>}
      {me?.status==='ADMITTED'&&<aside className="interview-people-panel space-y-4 rounded-xl border border-slate-300 p-4"><h2 className="font-semibold">Participants · {session.capacity} places</h2>
        {session.participants.map(p=><div key={p.userId} className="space-y-2 border-b border-slate-300 pb-3"><p>{p.name}{p.userId===user?.id?' (you)':''}</p><p className="text-xs text-slate-500">{p.role} · {p.status} · {p.recordingConsent?'Recording consented':'No recording consent'}</p>
          {moderator&&p.userId!==user?.id&&p.status!=='REMOVED'&&session.status!=='ENDED'&&<div className="flex flex-wrap gap-2">
            {p.status==='WAITING'&&<button disabled={busy||!live} onClick={()=>void action({action:'admit',userId:p.userId})}>Admit</button>}
            {p.role!=='MODERATOR'&&<><button disabled={busy} onClick={()=>void action({action:'permission',userId:p.userId,canEdit:!p.canEdit,canPublish:p.canPublish})}>{p.canEdit?'Revoke editing':'Allow editing'}</button>
              <button disabled={busy} onClick={()=>void action({action:'permission',userId:p.userId,canEdit:p.canEdit,canPublish:!p.canPublish})}>{p.canPublish?'Disable publishing':'Allow publishing'}</button></>}
            <button disabled={busy} onClick={()=>issueWarning(p.userId,p.name)}>Issue warning</button>
            <button className="interview-danger" disabled={busy} onClick={()=>void action({action:'remove',userId:p.userId})}>Remove</button></div>}
        </div>)}
        {moderator&&session.status!=='ENDED'&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action({action:'invite',email:f.get('email'),moderator:f.get('moderator')==='on'});}}>
          <label>Invite by email<input className="mt-1 w-full rounded border p-2" name="email" type="email" required placeholder="Email address"/></label>
          {session.kind==='GD'&&<label className="block text-sm"><input type="checkbox" name="moderator"/> Add as staff moderator</label>}
          <button disabled={busy}>Send invitation</button></form>}
        {moderator&&session.invitations?.map(invite=><div key={invite.id} className="space-y-2 border-t border-slate-300 pt-3">
          <p>{invite.email}</p><p className="text-sm">{invite.deliveryStatus==='SENT'?'Email accepted by mail server':invite.deliveryStatus==='FAILED'?'Email failed to send':'Email queued'} · {invite.claimedUserId?'Account linked':'Awaiting student sign-in'}</p>
          {session.status!=='ENDED'&&<button disabled={busy||invite.deliveryStatus==='PENDING'} onClick={()=>void action({action:'resend-invite',invitationId:invite.id})}>Resend email</button>}
        </div>)}
        {moderator&&<section className="interview-proctor-panel"><h3>Proctor activity history</h3>
          <p>{session.proctorEvents.filter(event=>event.violationCount>0).length} recorded monitoring events</p>
          {session.proctorEvents.map(event=><article key={event.id}><strong>{event.name} · {event.eventType.replaceAll('_',' ').toLowerCase()}</strong>
            <span>{new Date(event.startedAt).toLocaleString()} · {event.durationMs===null?'In progress':`${Math.round(event.durationMs/1000)} sec`}</span>
            {event.signals.length>0&&<small>{event.signals.map(signal=>signal.replaceAll('_',' ').toLowerCase()).join(', ')}</small>}
            {typeof event.detail.message==='string'&&<p>{event.detail.message}</p>}</article>)}
        </section>}
      </aside>}
      </div>
    </div>
  </main>;
}
