import { useEffect, useState } from 'react';
import { getAttempt, type AptitudeAttempt } from '../api/aptitude';
import { useCodingCountdown } from '../hooks/useCodingCountdown';
import { request } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { PageTitle } from '../components/PageTitle';

import { Link, useParams } from 'react-router';
import { SolutionEditor } from '../components/SolutionEditor';
import { linkClass } from '../components/linkStyles';
interface Problem {
  title: string; statement: string; constraints: string; difficulty: string;
  timeLimitMs: number; memoryLimitMb: number;
  samples: {sortOrder: number; input: string; expectedOutput: string}[];
  hiddenTestCaseCount: number;
}
interface Score { awardedMarks?: number; maxMarks?: number; runtimeMs?: number; compileOutput?: string; verdict: string; testsPassed: number; testsTotal: number }
interface Run extends Score { samples: {sortOrder: number; output: string; verdict: string}[] }
interface Submission extends Score { language: Language; id: string; createdAt: string }
const panel = 'rounded-lg border border-slate-200 bg-white p-5 space-y-4';
const labels = { PYTHON: 'Python 3', JAVA: 'Java', CPP: 'C++' };
type Language = keyof typeof labels;
const templates = {
  PYTHON: '# Read input and print your answer\n',
  JAVA: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n    }\n}\n',
  CPP: '#include <iostream>\n\nint main() {\n    return 0;\n}\n',
};

function scoreText(score: Score) {
  return score.verdict.replaceAll('_', ' ').toLowerCase() + ' · ' + score.testsPassed + '/' + score.testsTotal + ' passed' + (score.awardedMarks == null ? '' : ' · ' + score.awardedMarks + '/' + score.maxMarks + ' marks');
}

export function PracticePage() {
  const { user } = useAuth();
  const { problemId, attemptId } = useParams();
  return user && problemId && <Practice key={user.id + problemId + (attemptId ?? '')} attemptId={attemptId} problemId={problemId} draftKey={'preppilot.draft.' + user.id + '.' + problemId + (attemptId ? '.' + attemptId : '')} />;
}

function Practice({draftKey, problemId, attemptId}: {attemptId?: string;draftKey: string; problemId: string}) {
  const examApi = attemptId ? `/api/attempts/${attemptId}/coding/${problemId}` : undefined;
  const [attempt, setAttempt] = useState<AptitudeAttempt>();
  const countdown = useCodingCountdown(attempt);
  const codingLocked = Boolean(attemptId) && (!countdown || countdown.seconds === 0);
  const [problem, setProblem] = useState<Problem>();
  const [history, setHistory] = useState<Submission[]>([]);
  const [language, setLanguage] = useState<Language>('PYTHON');
  function keyFor(lang: Language) { return lang === 'PYTHON' ? draftKey : draftKey + '.' + lang; }
  function readDraft(lang: Language) {
    try { return localStorage.getItem(keyFor(lang)) ?? templates[lang]; } catch { return templates[lang]; }
  }
  const [code, setCode] = useState(() => {
    return readDraft('PYTHON');
  });
  const [result, setResult] = useState<Run | Submission>();
  const [pending, setPending] = useState<'run' | 'submit'>();
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      attemptId ? getAttempt(attemptId) : Promise.resolve(undefined),
      request<Problem>(examApi ?? '/api/coding-problems/' + problemId),
      request<Submission[]>(examApi ? examApi + '/history' : '/api/submissions?problemId=' + problemId),
    ]).then(([assessment, loaded, entries]) => {
      if (active) { setAttempt(assessment); setProblem(loaded); setHistory(entries); }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [loadAttempt, problemId, examApi, attemptId]);

  async function evaluate(action: 'run' | 'submit') {
    setPending(action);
    setError('');
    setResult(undefined);
    try {
      const options = { method: 'POST' as const, body: { problemId, language, sourceCode: code } };
      if (action === 'run') {
        setResult(await request<Run>((examApi ?? '/api/coding') + '/run', options));
      } else {
        const submission = await request<Submission>((examApi ?? '/api/coding') + '/submit', options);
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
    <Link className={linkClass} to={attemptId ? `/student/attempts/${attemptId}/coding` : "/student/practice"}>{attemptId ? "Exam coding marks" : "All coding problems"}</Link>
    {countdown && <p role="timer" aria-label="Coding time remaining" className="font-mono">{countdown.label}</p>}
    {countdown?.seconds === 0 && <Alert variant="info">Coding time has ended. Return to the coding section to view your result.</Alert>}
    <PageTitle title={problem.title} description={problem.statement} />
    <div className="grid items-start gap-5 md:grid-cols-[2fr_3fr]">
      <section className={panel}>
        <h2 className="text-lg font-semibold">Problem details</h2>
        <p>{problem.constraints}</p>
        <p className="text-sm text-slate-600">{problem.difficulty} · {problem.timeLimitMs} ms · {problem.memoryLimitMb} MB</p>
        {problem.samples.map(sample => <div key={sample.sortOrder} className="rounded bg-slate-50 p-3">
          <h3 className="font-medium">Sample {sample.sortOrder}</h3>
          <p className="mt-2 text-sm">Input</p><pre>{sample.input}</pre>
          <p className="mt-2 text-sm">Expected output</p><pre>{sample.expectedOutput}</pre>
        </div>)}
        <p className="text-sm text-slate-600">Run checks the samples. Submit also checks {problem.hiddenTestCaseCount} hidden cases and saves your result.</p>
      </section>
      <section className={panel}>
        <label>Language <select disabled={!!pending} value={language} onChange={e => {
          const next = e.target.value as Language;
          setLanguage(next); setCode(readDraft(next)); setResult(undefined); setError('');
        }}>{(Object.keys(labels) as Language[]).map(lang => <option key={lang} value={lang}>{labels[lang]}</option>)}</select></label>
        <SolutionEditor key={language} language={language} label={labels[language] + ' solution'} code={code} disabled={!!pending} onChange={next => {
          setCode(next); setResult(undefined); setError('');
          try { localStorage.setItem(keyFor(language), next); } catch { /* Storage may be disabled. */ }
        }} />
        <div className="flex gap-3">
          <Button variant="secondary" disabled={!!pending || codingLocked || !code.trim()} onClick={() => evaluate('run')}>{pending === 'run' ? 'Running…' : 'Run'}</Button>
          <Button disabled={!!pending || codingLocked || !code.trim()} onClick={() => evaluate('submit')}>{pending === 'submit' ? 'Submitting…' : 'Submit'}</Button>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        {result && <div role="status" className="space-y-2 rounded bg-slate-50 p-3">
          <strong>{'samples' in result ? 'Sample run' : 'Submission'} · {scoreText(result)}</strong>
          {result.compileOutput && <pre className="whitespace-pre-wrap">{result.compileOutput}</pre>}
          {result.runtimeMs != null && <p>Longest test: {result.runtimeMs} ms</p>}
          {'samples' in result && result.samples.map(sample => <div key={sample.sortOrder}>
            <p>Sample {sample.sortOrder} output</p><pre className="whitespace-pre-wrap break-all">{sample.output || '(empty)'}</pre>
          </div>)}
        </div>}
      </section>
    </div>
    <section className={panel}><h2 className="font-semibold">Submission history</h2>
      {history.length === 0 ? <p>No submissions yet.</p> : <ul className="divide-y divide-slate-200">
        {history.map(entry => <li key={entry.id} className="flex flex-wrap justify-between gap-3 py-2">
          <span>{scoreText(entry)}</span><span>{labels[entry.language]} {entry.runtimeMs != null && entry.runtimeMs + " ms"}</span>{entry.createdAt && <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>}
        </li>)}</ul>}
    </section>
  </section>;
}

