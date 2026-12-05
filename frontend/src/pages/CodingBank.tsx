import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { request } from '../api/client';
import { PageTitle } from '../components/PageTitle';
import { linkClass } from '../components/linkStyles';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';

const adminPath = '/admin/coding-problems';
const adminApi = '/api' + adminPath;
const levels = ['EASY', 'MEDIUM', 'HARD'];
const visibilityLabels = { PRACTICE: 'Practice', ASSESSMENT_ONLY: 'Assessment only', BOTH: 'Both' };
type Visibility = keyof typeof visibilityLabels;
interface Summary { id: string; title: string; topic: string; difficulty: string; active: boolean; visibility: Visibility }
interface Topic { id: string; name: string }
interface Test { input: string; expectedOutput: string; hidden: boolean }
interface Form {
  title: string; statement: string; constraints: string | null; topicId: string; difficulty: string;
  timeLimitMs: number; memoryLimitMb: number; active: boolean; visibility: Visibility; cases: Test[];
}
function emptyCase(): Test { return { input: '', expectedOutput: '', hidden: true }; }

function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    request<T>(path).then(result => { if (current) setData(result); })
      .catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [path, attempt]);
  return { data, error, retry: () => { setError(''); retry(n => n + 1); } };
}

export function CodingBank({ admin = false }: { admin?: boolean }) {
  const list = useLoad<Summary[]>(admin ? adminApi : '/api/coding-problems');
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('');
  const rows = list.data?.filter(p => (!topic || p.topic === topic) && (!level || p.difficulty === level));
  return <section className="space-y-5">
    <PageTitle title={admin ? 'Coding problem bank' : 'Coding practice'} description={admin ? 'Manage problems and their test cases.' : 'Choose a problem to solve.'} />
    {admin && <Link className={linkClass} to={adminPath + '/new'}>Add problem</Link>}
    {list.error && <Alert variant="error">{list.error} <button onClick={list.retry}>Retry</button></Alert>}
    {!list.data && !list.error && <p role="status">Loading problems…</p>}
    {list.data && <>
      <div className="flex flex-wrap gap-5">
        <label>Topic <select value={topic} onChange={e => setTopic(e.target.value)}><option value="">All topics</option>
          {[...new Set(list.data.map(p => p.topic))].sort().map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Difficulty <select value={level} onChange={e => setLevel(e.target.value)}><option value="">All levels</option>
          {levels.map(l => <option key={l}>{l}</option>)}</select></label>
      </div>
      {rows?.length ? <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {rows.map(p => <li key={p.id} className="p-4"><Link className={linkClass}
          to={(admin ? adminPath : '/student/practice') + '/' + p.id}>{p.title}</Link>
          <p className="text-sm text-slate-600">{p.topic} · {p.difficulty}{admin && ` / ${visibilityLabels[p.visibility] ?? 'Both'}`}{admin && (p.active ? ' · Active' : ' · Archived')}</p></li>)}
      </ul> : <p>No matching coding problems.</p>}
    </>}
  </section>;
}

export function ProblemEditor() {
  const { id } = useParams();
  return <EditorLoader key={id ?? 'new'} id={id} />;
}

function EditorLoader({ id }: { id?: string }) {
  const topics = useLoad<Topic[]>(adminApi + '/topics');
  if (topics.error) return <Alert variant="error">{topics.error} <button onClick={topics.retry}>Retry</button></Alert>;
  if (!topics.data) return <p>Loading topics…</p>;
  if (!topics.data.length) return <p>A coding topic is needed before adding problems.</p>;
  if (id) return <ExistingProblem id={id} topics={topics.data} />;
  const initial: Form = { title: '', statement: '', constraints: '', topicId: topics.data[0].id, difficulty: 'EASY',
    timeLimitMs: 2000, memoryLimitMb: 256, active: true, visibility: 'BOTH', cases: [emptyCase(), emptyCase()] };
  return <ProblemForm topics={topics.data} initial={initial} />;
}

function ExistingProblem({ id, topics }: { id: string; topics: Topic[] }) {
  const detail = useLoad<Form>(adminApi + '/' + id);
  if (detail.error) return <Alert variant="error">{detail.error} <button onClick={detail.retry}>Retry</button></Alert>;
  return detail.data ? <ProblemForm id={id} initial={detail.data} topics={topics} /> : <p>Loading problem…</p>;
}

function ProblemForm({ id, topics, initial }: { id?: string; topics: Topic[]; initial: Form }) {
  const [form, setForm] = useState({ ...initial, visibility: initial.visibility ?? 'BOTH' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const change = (patch: Partial<Form>) => setForm(previous => ({ ...previous, ...patch }));
  const changeTest = (index: number, patch: Partial<Test>) =>
    change({ cases: form.cases.map((t, i) => i === index ? { ...t, ...patch } : t) });
  if (saved) return <section className="space-y-4"><h1 className="text-xl font-semibold">{form.title} saved</h1>
    <Link className={linkClass} to={adminPath}>Return to problem bank</Link></section>;
  return <form className="max-w-3xl space-y-5" onSubmit={async e => {
    e.preventDefault(); setError('');
    if (form.active && (!form.cases.some(t => t.hidden) || !form.cases.some(t => !t.hidden))) {
      setError('An active problem needs a visible sample and a hidden test.'); return;
    }
    setBusy(true);
    try { await request(id ? adminApi + '/' + id : adminApi, { method: id ? 'PUT' : 'POST', body: form }); setSaved(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save problem.'); }
    finally { setBusy(false); }
  }}>
    <PageTitle title={id ? 'Edit coding problem' : 'Add coding problem'} description="Visible samples appear when students open an eligible problem. All cases count on submission." />
    <fieldset disabled={busy} className="space-y-4 rounded-lg border bg-white p-5 [&_label]:block [&_textarea]:w-full [&_textarea]:rounded [&_textarea]:border [&_input]:border">
      <label>Title <input className="block w-full" required maxLength={200} value={form.title} onChange={e => change({ title: e.target.value })} /></label>
      <label>Statement <textarea rows={4} required value={form.statement} onChange={e => change({ statement: e.target.value })} /></label>
      <label>Constraints <textarea value={form.constraints ?? ''} onChange={e => change({ constraints: e.target.value })} /></label>
      <div className="flex flex-wrap gap-4">
        <label>Topic <select value={form.topicId} onChange={e => change({ topicId: e.target.value })}>{topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Difficulty <select value={form.difficulty} onChange={e => change({ difficulty: e.target.value })}>{levels.map(l => <option key={l}>{l}</option>)}</select></label>
      </div>
      <label>Question visibility <select value={form.visibility} onChange={e => change({ visibility: e.target.value as Visibility })}>
        {Object.entries(visibilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <p className="text-sm text-slate-600">Practice is for self-study. Assessment only is available through an authorized exam attempt. Both allows either use.</p>
      <div className="flex flex-wrap gap-4">
        <label>Time limit (ms) <input type="number" required min={100} max={10000} value={form.timeLimitMs || ''} onChange={e => change({ timeLimitMs: Number(e.target.value) })} /></label>
        <label>Memory limit (MB) <input type="number" required min={16} max={512} value={form.memoryLimitMb || ''} onChange={e => change({ memoryLimitMb: Number(e.target.value) })} /></label>
      </div>
      {form.cases.map((t, i) => <fieldset key={i} className="space-y-2 rounded border p-3"><legend>Test case {i + 1}</legend>
        <label>Input <textarea value={t.input} onChange={e => changeTest(i, { input: e.target.value })} /></label>
        <label>Expected output <textarea value={t.expectedOutput} onChange={e => changeTest(i, { expectedOutput: e.target.value })} /></label>
        <label><input type="checkbox" checked={!t.hidden} onChange={e => changeTest(i, { hidden: !e.target.checked })} /> Visible sample</label>
        <button type="button" className={linkClass} onClick={() => change({ cases: form.cases.filter((_, j) => j !== i) })}>Remove case</button>
      </fieldset>)}
      <Button variant="secondary" onClick={() => change({ cases: [...form.cases, emptyCase()] })}>Add test case</Button>
      <label><input type="checkbox" checked={form.active} onChange={e => change({ active: e.target.checked })} /> Active (available for selected use)</label>
      {error && <Alert variant="error">{error}</Alert>}
      <Button type="submit">{busy ? 'Saving…' : 'Save problem'}</Button>
    </fieldset>
    <Link className={linkClass} to={adminPath}>Return to problem bank</Link>
  </form>;
}

