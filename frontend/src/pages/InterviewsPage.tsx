import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { interviews, type InterviewSummary } from '../api/interviews';
import { Button } from '../components/Button';

export function InterviewsPage() {
  const {user}=useAuth();const navigate=useNavigate();
  const [sessions,setSessions]=useState<InterviewSummary[]>([]);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [kind,setKind]=useState<'INTERVIEW'|'GD'>('INTERVIEW');
  const prefix=`/${user?.role.toLowerCase()}/interviews`;
  useEffect(()=>{let active=true;const load=()=>interviews.list().then(v=>{if(active)setSessions(v);}).catch(e=>{if(active)setError(e.message);});
    void load();const timer=setInterval(()=>void load(),15000);return()=>{active=false;clearInterval(timer);};},[]);
  return <section className="space-y-6">
    <div><p className="text-sm text-cyan-500">PrepPilot Live</p><h1 className="text-3xl font-semibold">Interviews & group discussions</h1>
      <p className="mt-2 text-slate-500">Scheduled conversations, shared code, and collaborative problem solving.</p></div>
    {error&&<p role="alert" className="text-red-500">{error}</p>}
    {user?.role!=='STUDENT'&&<form className="grid gap-4 rounded-xl border border-slate-300 p-5 md:grid-cols-2"
      onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');try{
        const result=await interviews.create({title:f.get('title'),kind,scheduledAt:new Date(String(f.get('scheduledAt'))).toISOString(),
          durationSeconds:Number(f.get('minutes'))*60,capacity:kind==='INTERVIEW'?2:Number(f.get('capacity')),
          studentEmail:String(f.get('studentEmail')||'').trim()||undefined});
        navigate(`${prefix}/${result.id}`);
      }catch(e){setError(e instanceof Error?e.message:'Could not schedule session');}finally{setBusy(false);}}}>
      <label>Session title<input className="mt-1 block w-full rounded border p-2" name="title" required maxLength={160}/></label>
      <label>Student email<input className="mt-1 block w-full rounded border p-2" name="studentEmail" type="email" required={kind==='INTERVIEW'} maxLength={255}/>
        <span className="text-sm text-slate-500">An invitation will be emailed. The student can register with this email before joining.</span></label>
      <label>Round<select className="mt-1 block w-full rounded border p-2" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>
        <option value="INTERVIEW">1:1 interview</option><option value="GD">Group discussion</option></select></label>
      <label>Start (your local time)<input className="mt-1 block w-full rounded border p-2" type="datetime-local" name="scheduledAt" required/></label>
      <label>Duration in minutes<input className="mt-1 block w-full rounded border p-2" type="number" name="minutes" min={1} max={240} defaultValue={30} required/></label>
      {kind==='GD'&&<label>Participants, including moderators<input className="mt-1 block w-full rounded border p-2" type="number" name="capacity" min={2} max={30} defaultValue={8} required/></label>}
      <Button type="submit" disabled={busy}>{busy?'Scheduling…':'Schedule session'}</Button>
    </form>}
    <div className="grid gap-4 md:grid-cols-2">{sessions.map(s=><Link className="rounded-xl border border-slate-300 p-5 hover:border-cyan-500" key={s.id} to={`${prefix}/${s.id}`}>
      <p className="text-xs font-semibold text-cyan-500">{s.kind==='GD'?'GROUP DISCUSSION':'1:1 INTERVIEW'} · {s.status}</p>
      <h2 className="mt-2 text-xl font-medium">{s.title}</h2><p className="mt-2 text-sm text-slate-500">{new Date(s.scheduledAt).toLocaleString()}</p></Link>)}</div>
    {!sessions.length&&<p className="text-slate-500">Your scheduled and invited sessions will appear here.</p>}
  </section>;
}
