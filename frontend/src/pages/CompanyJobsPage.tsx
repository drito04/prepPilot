import { useEffect, useState, type FormEvent } from 'react';
import { listCompanyJobs, saveCompanyJob, type CompanyJob } from '../api/companyMatching';

const emptyJob = { company: '', title: '', description: '', aptitudeWeight: 0.5, codingWeight: 0.5, active: true };
export function CompanyJobsPage() {
  const [jobs, setJobs] = useState<CompanyJob[]>([]);
  const [draft, setDraft] = useState(emptyJob);
  const [editing, setEditing] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  useEffect(() => {
    let active = true;
    listCompanyJobs().then(data => { if (active) setJobs(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Could not load jobs.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault(); setError(''); setSaved('');
    if (draft.aptitudeWeight + draft.codingWeight <= 0) { setError('At least one performance weight must be positive.'); return; }
    setBusy(true);
    try {
      const job = await saveCompanyJob(draft, editing);
      setJobs(current => [...current.filter(j => j.id !== job.id), job]);
      setDraft(emptyJob); setEditing(undefined); setSaved('Job description saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save job.'); }
    finally { setBusy(false); }
  }
  const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2';
  return <section className="grid gap-6">
    <header><h1 className="text-2xl font-bold">Company job descriptions</h1><p className="mt-2 text-slate-600">Add real roles for student recommendations. Keep company names consistent across roles.</p></header>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {saved && <p role="status">{saved}</p>}
    <form onSubmit={save} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">{editing ? 'Edit role' : 'Add role'}</h2>
      <label>Company<input required maxLength={200} className={fieldClass} value={draft.company} onChange={e => setDraft({ ...draft, company: e.target.value })} /></label>
      <label>Role title<input required maxLength={200} className={fieldClass} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
      <label>Job description<textarea required minLength={20} maxLength={20000} rows={8} className={fieldClass} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
      <p className="text-sm text-slate-600">Use “Required” and “Preferred” headings to distinguish skills. Performance weights express how much this role values aptitude versus coding; they are normalized automatically.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Aptitude weight<input required type="number" min="0" max="1" step="0.05" className={fieldClass} value={draft.aptitudeWeight} onChange={e => setDraft({ ...draft, aptitudeWeight: Number(e.target.value) })} /></label>
        <label>Coding weight<input required type="number" min="0" max="1" step="0.05" className={fieldClass} value={draft.codingWeight} onChange={e => setDraft({ ...draft, codingWeight: Number(e.target.value) })} /></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} />Include in student matching</label>
      <div className="flex gap-3"><button disabled={busy} className="rounded-lg bg-brand-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save role'}</button>
        {editing && <button type="button" disabled={busy} onClick={() => { setEditing(undefined); setDraft(emptyJob); }}>Cancel edit</button>}</div>
    </form>
    {loading ? <p role="status">Loading roles…</p> : jobs.length === 0 ? <p>No roles added yet.</p> : <ul className="grid gap-3">{jobs.map(job => <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div><h2 className="font-semibold">{job.company} · {job.title}</h2><p>{job.active ? 'Active' : 'Inactive'}</p></div>
      <button disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2" onClick={() => { setDraft(job); setEditing(job.id); setSaved(''); }}>Edit {job.title}</button>
    </li>)}</ul>}
  </section>;
}
