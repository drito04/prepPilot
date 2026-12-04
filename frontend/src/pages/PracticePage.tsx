import { useEffect, useState } from 'react';
import { request } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { PageTitle } from '../components/PageTitle';

// The first practice problem is seeded by Flyway V5_1.
const problemId = '65648a47-b246-431e-9235-fddd6946e982';
interface Problem {
  title: string; statement: string; constraints: string; difficulty: string;
  samples: {sortOrder: number; input: string; expectedOutput: string}[];
  hiddenTestCaseCount: number;
}
interface Score { verdict: string; testsPassed: number; testsTotal: number }
interface Run extends Score { samples: {sortOrder: number; output: string; verdict: string}[] }
interface Submission extends Score { id: string; createdAt: string }
const panel = 'rounded-lg border border-slate-200 bg-white p-5 space-y-4';
const starter = '# Read input and print your answer\n';

function scoreText(score: Score) {
  return score.verdict.replaceAll('_', ' ').toLowerCase() + ' · ' + score.testsPassed + '/' + score.testsTotal + ' passed';
}

export function PracticePage() {
  const { user } = useAuth();
  return user && <Practice key={user.id} draftKey={'preppilot.draft.' + user.id + '.' + problemId} />;
}

function Practice({draftKey}: {draftKey: string}) {
  const [problem, setProblem] = useState<Problem>();
  const [history, setHistory] = useState<Submission[]>([]);
  const [code, setCode] = useState(() => {
    try { return localStorage.getItem(draftKey) ?? starter; } catch { return starter; }
  });
  const [result, setResult] = useState<Run | Submission>();
  const [pending, setPending] = useState<'run' | 'submit'>();
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      request<Problem>('/api/coding-problems/' + problemId),
      request<Submission[]>('/api/submissions?problemId=' + problemId),
    ]).then(([loaded, entries]) => {
      if (active) { setProblem(loaded); setHistory(entries); }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [loadAttempt]);

  async function evaluate(action: 'run' | 'submit') {
    setPending(action);
    setError('');
    setResult(undefined);
    try {
      const options = { method: 'POST' as const, body: { problemId, sourceCode: code } };
      if (action === 'run') {
        setResult(await request<Run>('/api/coding/run', options));
      } else {
        const submission = await request<Submission>('/api/coding/submit', options);
        setResult(submission);
        setHistory(previous => [submission, ...previous]);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Request failed. Please retry.'); }
    finally { setPending(undefined); }
  }

  if (!problem) return error ? <div className="space-y-3"><Alert variant="error">{error}</Alert>
    <Button onClick={() => { setError(''); setLoadAttempt(n => n + 1); }}>Try again</Button></div>
    : <p role="status">Loading coding practice…</p>;

  return <section className="space-y-6">
    <PageTitle title={problem.title} description={problem.statement} />
    <div className="grid items-start gap-5 md:grid-cols-[2fr_3fr]">
      <section className={panel}>
        <h2 className="text-lg font-semibold">Problem details</h2>
        <p>{problem.constraints}</p>
        {problem.samples.map(sample => <div key={sample.sortOrder} className="rounded bg-slate-50 p-3">
          <h3 className="font-medium">Sample {sample.sortOrder}</h3>
          <p className="mt-2 text-sm">Input</p><pre>{sample.input}</pre>
          <p className="mt-2 text-sm">Expected output</p><pre>{sample.expectedOutput}</pre>
        </div>)}
        <p className="text-sm text-slate-600">Run checks the samples. Submit also checks {problem.hiddenTestCaseCount} hidden cases and saves your result.</p>
      </section>
      <section className={panel}>
        <label htmlFor="solution" className="block font-semibold">Python 3 solution</label>
        <textarea id="solution" spellCheck={false} readOnly={!!pending} value={code} rows={9}
          className="w-full rounded-md bg-slate-900 p-4 font-mono text-sm text-white"
          onChange={e => {
            const next = e.target.value;
            setCode(next); setResult(undefined); setError('');
            try { localStorage.setItem(draftKey, next); } catch { /* Editing still works when storage is unavailable. */ }
          }} />
        <div className="flex gap-3">
          <Button variant="secondary" disabled={!!pending || !code.trim()} onClick={() => evaluate('run')}>{pending === 'run' ? 'Running…' : 'Run'}</Button>
          <Button disabled={!!pending || !code.trim()} onClick={() => evaluate('submit')}>{pending === 'submit' ? 'Submitting…' : 'Submit'}</Button>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        {result && <div role="status" className="space-y-2 rounded bg-slate-50 p-3">
          <strong>{'samples' in result ? 'Sample run' : 'Submission'} · {scoreText(result)}</strong>
          {'samples' in result && result.samples.map(sample => <div key={sample.sortOrder}>
            <p>Sample {sample.sortOrder} output</p><pre className="whitespace-pre-wrap break-all">{sample.output || '(empty)'}</pre>
          </div>)}
        </div>}
      </section>
    </div>
    <section className={panel}><h2 className="font-semibold">Submission history</h2>
      {history.length === 0 ? <p>No submissions yet.</p> : <ul className="divide-y divide-slate-200">
        {history.map(entry => <li key={entry.id} className="flex flex-wrap justify-between gap-3 py-2">
          <span>{scoreText(entry)}</span><time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
        </li>)}</ul>}
    </section>
  </section>;
}
