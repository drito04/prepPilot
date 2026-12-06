import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { request } from '../api/client';
import { PageTitle } from '../components/PageTitle';
import { linkClass } from '../components/linkStyles';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { CodingDifficulty } from '../components/CodingDifficulty';
import { Loading } from '../components/Loading';
import { codingProblemSlugs, dsaPath } from '../lib/codingPaths';

const adminPath = '/admin/coding-problems';
const adminApi = '/api' + adminPath;
const levels = ['EASY', 'MEDIUM', 'HARD'];
const visibilityLabels = { PRACTICE: 'Practice', ASSESSMENT_ONLY: 'Assessment only', BOTH: 'Both' };
type Visibility = keyof typeof visibilityLabels;
interface Summary { id: string; title: string; topic: string; difficulty: string; active: boolean; visibility: Visibility; solved?: boolean; tags?: string[] }
function tagsFor(problem: Summary): string[] {
  return problem.tags?.length ? problem.tags : [problem.topic];
}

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
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const topic = params.get('topic') ?? '';
  const level = params.get('difficulty') ?? '';
  const search = query.trim().toLowerCase();
  const filtered = Boolean(query || topic || level);
  const topicCounts = new Map<string, number>();
  for (const problem of list.data ?? []) {
    for (const tag of new Set(tagsFor(problem))) topicCounts.set(tag, (topicCounts.get(tag) ?? 0) + 1);
  }
  const topics = [...topicCounts.keys()].sort();
  const progress = !admin && list.data?.every(problem => typeof problem.solved === 'boolean') ? list.data : undefined;
  const solvedCount = progress?.filter(problem => problem.solved).length ?? 0;
  const rows = list.data?.filter(problem => (!topic || tagsFor(problem).includes(topic) || (!topics.includes(topic) && problem.topic === topic))
    && (!level || problem.difficulty === level)
    && (!search || [problem.title, problem.topic, ...(problem.tags ?? [])].some((text) => text.toLowerCase().includes(search))));
  const filterClass = 'min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm';
  const returnTo = '/student/practice' + (params.size ? '?' + params.toString() : '');
  const slugs = codingProblemSlugs(list.data ?? []);

  function updateFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    for (const name of ['q', 'topic', 'difficulty']) next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <section className={`grid items-start gap-5 ${admin ? '' : 'xl:grid-cols-[minmax(0,1fr)_15rem]'}`}>
      <div className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-5 rounded-xl border border-slate-200 bg-white bg-linear-to-br from-brand-50 to-transparent p-5 sm:p-6">
        <PageTitle title={admin ? 'Coding problem bank' : 'Coding practice'}
          description={admin ? 'Manage problems and their test cases.' : 'Find a problem, test your approach, and review your submissions.'} />
        {admin && <Link className={linkClass} to={adminPath + '/new'}>Add problem</Link>}
        {progress && <div className="min-w-0 grow rounded-lg border border-slate-200 bg-white px-4 py-3 sm:max-w-62">
          <p className="text-xs font-semibold text-slate-600">Practice progress</p>
          <p className="mt-1 text-lg font-semibold">{solvedCount} <span className="text-sm font-normal text-slate-600">/ {progress.length} solved</span></p>
          <progress className="coding-progress mt-2 block h-1.5 w-full" aria-label="Problems solved"
            value={solvedCount} max={progress.length || 1} />
        </div>}
      </header>
      {list.error && <Alert variant="error">{list.error} <button className="ml-2 underline" onClick={list.retry}>Retry</button></Alert>}
      {!list.data && !list.error && <Loading label="Loading coding problems…" />}
      {list.data && <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]">
          <label className="grid gap-1 text-sm font-medium sm:col-span-2 lg:col-span-1">
            Search problems
            <input className={filterClass} type="search" placeholder="Title or tag" value={query}
              onChange={event => updateFilter('q', event.target.value)} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Tag
            <select className={filterClass} value={topic} onChange={event => updateFilter('topic', event.target.value)}>
              <option value="">All tags</option>
              {topic && !topics.includes(topic) && <option value={topic}>{topic}</option>}
              {topics.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Difficulty
            <select className={filterClass} value={level} onChange={event => updateFilter('difficulty', event.target.value)}>
              <option value="">All levels</option>
              {level && !levels.includes(level) && <option value={level}>{level}</option>}
              {levels.map(value => <option key={value} value={value}>{value[0] + value.slice(1).toLowerCase()}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-sm">
          <p role="status" className="text-slate-600">{rows?.length ?? 0} of {list.data.length} problems</p>
          {filtered && <button type="button" className={linkClass} onClick={clearFilters}>Clear filters</button>}
        </div>
        {rows?.length ? (
          <table className="w-full table-fixed border-collapse text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr><th className="px-4 py-3" scope="col">Problem</th>
                <th className="w-18 px-2 py-3 sm:w-25" scope="col">Difficulty</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map(problem => <tr key={problem.id} className="hover:bg-brand-50 focus-within:bg-brand-50">
                <th className="relative px-4 py-3 text-left font-semibold" scope="row">
                  <Link className="wrap-anywhere hover:text-brand-700 after:absolute after:inset-0"
                    to={admin ? `${adminPath}/${problem.id}` : `${dsaPath}/${slugs.get(problem.id)}`}
                    state={admin ? undefined : { returnTo }}>{problem.title}</Link>
                  {problem.solved && <span className="ml-2 text-xs text-green-800" title="Solved">✓<span className="sr-only"> Solved</span></span>}
                  <span className="mt-1 flex flex-wrap gap-1">
                    {tagsFor(problem).map((tag) => <span key={tag} className="rounded bg-slate-100 px-2 py-0.5 text-xs">{tag}</span>)}
                  </span>
                  {admin && <span className="mt-0.5 block text-xs font-normal text-slate-600">{visibilityLabels[problem.visibility] ?? 'Both'} · {problem.active ? 'Active' : 'Archived'}</span>}
                </th>
                <td className="px-2 py-3"><CodingDifficulty difficulty={problem.difficulty} /></td>
              </tr>)}
            </tbody>
          </table>
        ) : <p className="p-8 text-center text-sm text-slate-600">{filtered ? 'No matching coding problems. Try a different search or filter.' : 'No coding problems are available yet.'}</p>}
      </div>}
      </div>
      {!admin && topics.length > 0 && <aside className="hidden rounded-xl border border-slate-200 bg-white p-4 xl:sticky xl:top-4 xl:block" aria-label="Browse by tag">
        <h2 className="mb-3 font-semibold">Browse by tag</h2>
        <div className="flex max-h-86 flex-wrap gap-1 overflow-y-auto xl:flex-col xl:flex-nowrap">
          {topics.map(name => <button key={name} type="button" aria-pressed={topic === name}
            className="flex items-center justify-between gap-3 rounded-lg border border-transparent px-2.5 py-1.5 text-left text-sm hover:bg-slate-100 aria-pressed:border-slate-200 aria-pressed:bg-brand-50 aria-pressed:text-brand-700"
            onClick={() => updateFilter('topic', topic === name ? '' : name)}>
            <span className="wrap-anywhere">{name}</span><span className="tabular-nums text-slate-600">{topicCounts.get(name)}</span>
          </button>)}
        </div>
      </aside>}
    </section>
  );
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

