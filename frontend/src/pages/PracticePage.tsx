import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { twoSumProblemId } from '../lib/codingPaths';
import { getAttempt, type AptitudeAttempt } from '../api/aptitude';
import { useCodingCountdown } from '../hooks/useCodingCountdown';
import { request } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { CodingDifficulty } from '../components/CodingDifficulty';
import { Loading } from '../components/Loading';
import { PanelTabs } from '../components/PanelTabs';
import { SolutionEditor } from '../components/SolutionEditor';
import { linkClass } from '../components/linkStyles';
import { formatDateTime } from '../lib/format';
interface Problem {
  title: string; statement: string; constraints: string; difficulty: string;
  timeLimitMs: number; memoryLimitMb: number;
  samples: {sortOrder: number; input: string; expectedOutput: string}[];
  hiddenTestCaseCount: number;
}
interface Score { awardedMarks?: number; maxMarks?: number; runtimeMs?: number; compileOutput?: string; verdict: string; testsPassed: number; testsTotal: number }
interface Run extends Score { samples: {sortOrder: number; output: string; verdict: string}[] }
interface Submission extends Score { language: Language; id: string; createdAt: string }
const labels = { PYTHON: 'Python 3', JAVA: 'Java', CPP: 'C++' };
const filenames = { PYTHON: 'main.py', JAVA: 'Main.java', CPP: 'main.cpp' };
const twoSumExplanations: Record<number, string> = {
  1: 'The values at indices 0 and 3 are 4 and 5. Their sum is 9.',
  2: 'The values at indices 0 and 3 are −6 and 6. Their sum is 0.',
};
type Language = keyof typeof labels;
const templates = {
  PYTHON: '# Read input and print your answer\n',
  JAVA: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n    }\n}\n',
  CPP: '#include <iostream>\n\nint main() {\n    return 0;\n}\n',
};

function verdictText(verdict: string) {
  return verdict.replaceAll('_', ' ').toLowerCase();
}

function scoreText(score: Score) {
  const marks = score.awardedMarks == null ? '' : ` · ${score.awardedMarks}/${score.maxMarks} marks`;
  return `${verdictText(score.verdict)} · ${score.testsPassed}/${score.testsTotal} passed${marks}`;
}

function OutputBlock({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0">
    <h4 className="mb-1 text-xs font-semibold text-slate-600">{label}</h4>
    <pre className="prep-terminal max-h-42 overflow-auto rounded-md px-3 py-2 text-xs leading-relaxed">{value || '(empty)'}</pre>
  </div>;
}

export function PracticePage({ resolvedProblemId, focused = false }: { resolvedProblemId?: string; focused?: boolean } = {}) {
  const { user } = useAuth();
  const { problemId: paramId, attemptId } = useParams();
  const problemId = resolvedProblemId ?? paramId;
  return user && problemId && <Practice key={user.id + '.' + problemId + '.' + (attemptId ?? '')}
    attemptId={attemptId} problemId={problemId} focused={focused}
    draftKey={'preppilot.draft.' + user.id + '.' + problemId + (attemptId ? '.' + attemptId : '')} />;
}

function Practice({ draftKey, problemId, attemptId, focused }: { attemptId?: string; draftKey: string; problemId: string; focused: boolean }) {
  const { state } = useLocation();
  const bankPath = '/student/practice';
  const returnTo = typeof state?.returnTo === 'string' && state.returnTo.startsWith(bankPath + '?')
    ? state.returnTo : bankPath;
  const examApi = attemptId ? `/api/attempts/${attemptId}/coding/${problemId}` : undefined;
  const historyPath = examApi ? examApi + '/history' : '/api/submissions?problemId=' + problemId;
  const [attempt, setAttempt] = useState<AptitudeAttempt>();
  const countdown = useCodingCountdown(attempt);
  const codingLocked = Boolean(attemptId) && (!countdown || countdown.seconds === 0);
  const [problem, setProblem] = useState<Problem>();
  const [history, setHistory] = useState<Submission[]>([]);
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [historyRequest, setHistoryRequest] = useState(0);
  const [selectedTab, setSelectedTab] = useState(0);
  const [testTab, setTestTab] = useState(0);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [draftStatus, setDraftStatus] = useState('');
  const [language, setLanguage] = useState<Language>(focused ? 'CPP' : 'PYTHON');
  function keyFor(lang: Language) { return lang === 'PYTHON' ? draftKey : draftKey + '.' + lang; }
  function readDraft(lang: Language) {
    try { return localStorage.getItem(keyFor(lang)) ?? templates[lang]; } catch { return templates[lang]; }
  }
  const [code, setCode] = useState(() => {
    return readDraft(focused ? 'CPP' : 'PYTHON');
  });
  const [result, setResult] = useState<Run | Submission>();
  const [pending, setPending] = useState<'run' | 'submit'>();
  const evaluating = useRef(false);
  const editorPanel = useRef<HTMLElement>(null);
  const workspaceGrid = useRef<HTMLDivElement>(null);
  const [problemPanelSize, setProblemPanelSize] = useState(() => {
    try { return Number(localStorage.getItem('preppilot.coding.problemPanelWidth')) || 50; }
    catch { return 50; }
  });
  const [testDrawerSize, setTestDrawerSize] = useState(() => {
    try { return Number(localStorage.getItem('preppilot.coding.testDrawerHeight')) || 180; }
    catch { return 180; }
  });
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    try { localStorage.setItem('preppilot.coding.problemPanelWidth', String(problemPanelSize)); }
    catch { /* Layout preference storage is optional. */ }
  }, [problemPanelSize]);

  useEffect(() => {
    try { localStorage.setItem('preppilot.coding.testDrawerHeight', String(testDrawerSize)); }
    catch { /* Layout preference storage is optional. */ }
  }, [testDrawerSize]);

  function startHorizontalResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (!focused || !workspaceGrid.current) return;
    event.preventDefault();
    const grid = workspaceGrid.current;
    const rect = grid.getBoundingClientRect();
    const move = (pointer: PointerEvent) => {
      const next = ((pointer.clientX - rect.left) / rect.width) * 100;
      setProblemPanelSize(Math.min(72, Math.max(28, next)));
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      document.body.style.removeProperty('cursor');
      document.body.style.removeProperty('user-select');
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  }

  function startVerticalResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (!focused || !editorPanel.current) return;
    event.preventDefault();
    const pane = editorPanel.current;
    const rect = pane.getBoundingClientRect();
    const move = (pointer: PointerEvent) => {
      const next = rect.bottom - pointer.clientY;
      setTestDrawerSize(Math.min(rect.height - 240, Math.max(120, next)));
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      document.body.style.removeProperty('cursor');
      document.body.style.removeProperty('user-select');
    };
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  }

  function moveHorizontalWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setProblemPanelSize(size => Math.min(72, Math.max(28, size + (event.key === 'ArrowRight' ? 2 : -2))));
  }

  function moveVerticalWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    setTestDrawerSize(height => Math.min(420, Math.max(120, height + (event.key === 'ArrowUp' ? 12 : -12))));
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      attemptId ? getAttempt(attemptId) : Promise.resolve(undefined),
      request<Problem>(examApi ?? '/api/coding-problems/' + problemId),
    ]).then(([assessment, loaded]) => {
      if (active) { setAttempt(assessment); setProblem(loaded); }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [loadAttempt, problemId, examApi, attemptId]);

  useEffect(() => {
    let active = true;
    request<Submission[]>(historyPath).then(entries => {
      if (!active) return;
      setHistory(previous => [...previous.filter(submission => !entries.some(entry => entry.id === submission.id)), ...entries]);
      setHistoryStatus('ready');
    }).catch(() => { if (active) setHistoryStatus('error'); });
    return () => { active = false; };
  }, [historyPath, historyRequest]);

  async function evaluate(action: 'run' | 'submit') {
    if (evaluating.current || codingLocked || !code.trim()) return;
    evaluating.current = true;
    setPending(action);
    if (focused) setTestTab(2);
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
    finally { evaluating.current = false; setPending(undefined); }
  }

  if (!problem) return error ? <div className="space-y-3"><Alert variant="error">{error}</Alert>
    <Button onClick={() => { setError(''); setLoadAttempt(n => n + 1); }}>Try again</Button></div>
    : <Loading label="Loading coding workspace…" />;

  const twoSum = focused && problemId === twoSumProblemId;
  const details = <div className="space-y-5">
    {focused && <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{twoSum ? '1. ' : ''}{problem.title}</h1>}
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <CodingDifficulty difficulty={problem.difficulty} />
      {twoSum && <span className="rounded-md border border-slate-200 px-2 py-0.5">Hash Maps</span>}
      {problem.timeLimitMs != null && <span>{problem.timeLimitMs} ms</span>}
      {problem.memoryLimitMb != null && <span>{problem.memoryLimitMb} MB</span>}
    </div>
    {twoSum && <div className="flex flex-wrap gap-2">
      <details className="text-sm text-slate-600">
        <summary className="w-fit cursor-pointer rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium">Hints</summary>
        <p className="mt-2 max-w-prose">For each value, look for its complement among the values you have already visited.</p>
      </details>
      <details className="text-sm text-slate-600">
        <summary className="w-fit cursor-pointer rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium">Companies</summary>
        <p className="mt-2 max-w-prose">Company tags have not been added for this question yet.</p>
      </details>
    </div>}
    <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-7">{problem.statement}</p>
    {!focused && problem.constraints && <div className="space-y-1">
      <h3 className="text-sm font-semibold">Constraints</h3>
      <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-slate-600">{problem.constraints}</p>
    </div>}
    {problem.samples.map(sample => <div key={sample.sortOrder} className={focused ? 'space-y-2 border-l-2 border-slate-300 pl-3' : 'space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3'}>
      <h3 className="text-sm font-semibold">{focused ? 'Example' : 'Sample'} {sample.sortOrder}</h3>
      <OutputBlock label="Input" value={sample.input} />
      <OutputBlock label={focused ? 'Output' : 'Expected output'} value={sample.expectedOutput} />
      {twoSum && twoSumExplanations[sample.sortOrder] && <p className="text-xs leading-5 text-slate-600"><strong>Explanation</strong> {twoSumExplanations[sample.sortOrder]}</p>}
    </div>)}
    {focused && problem.constraints && <div className="space-y-1">
      <h3 className="text-sm font-semibold">Constraints</h3>
      <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-slate-600">{problem.constraints}</p>
    </div>}
    <p className="text-xs leading-5 text-slate-600">{problem.samples.length || problem.hiddenTestCaseCount
      ? `Run checks the samples. Submit also checks ${problem.hiddenTestCaseCount} hidden cases and saves your result.`
      : 'Judging is unavailable until test cases are added. You can still read the problem and draft a solution.'}</p>
  </div>;

  const submissions = <div className="space-y-3">
    {historyStatus === 'loading' && <Loading label="Loading submissions…" />}
    {historyStatus === 'error' && <Alert variant="error">Could not load submissions. <button type="button" className="underline" onClick={() => {
      setHistoryStatus('loading');
      setHistoryRequest(previous => previous + 1);
    }}>Retry history</button></Alert>}
    {historyStatus === 'ready' && history.length === 0 && <p className="text-sm text-slate-600">No submissions yet.</p>}
    {history.length > 0 && <ul className="divide-y divide-slate-200">
      {history.map(entry => <li key={entry.id} className="space-y-1 py-3 first:pt-0">
        <p className={`text-sm font-semibold ${entry.verdict === 'ACCEPTED' ? 'text-green-800' : 'text-slate-900'}`}>{scoreText(entry)}</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          <span>{labels[entry.language]}{entry.runtimeMs != null && ` · ${entry.runtimeMs} ms`}</span>
          {entry.createdAt && <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>}
        </div>
      </li>)}
    </ul>}
  </div>;

  const problemTabs = [
    { label: 'Problem', icon: '▣', content: details },
    ...(twoSum ? [{ label: 'Solution', content: <div className="space-y-3 text-sm leading-6">
      <h2 className="text-lg font-semibold">One-pass hash map</h2>
      <p>Scan the array from left to right. At index <code>i</code>, look for <code>target − values[i]</code> in a map from values to earlier indices.</p>
      <p>If the complement is already in the map, print its index followed by <code>i</code>. Otherwise, store the current value and index before moving on. Looking up the complement before inserting keeps the two positions distinct.</p>
      <p className="text-slate-600">Expected time <code>O(n)</code> · Additional space <code>O(n)</code></p>
    </div>, icon: '</>' }] : []),
    { label: 'Submissions', icon: '◷', content: submissions },
    ...(twoSum ? [{ label: 'Peer Solutions', icon: '▤', content: <p className="text-sm text-slate-600">Peer solutions will appear here when they are available.</p> }] : []),
  ];

  const sample = problem.samples[sampleIndex];
  const results = <div className="space-y-3">
    {error && <Alert variant="error">{error}</Alert>}
    {!result && !pending && !error && <p className="text-sm text-slate-600">Run your code to compare its output against the samples.</p>}
    {pending && <Loading label={pending === 'run' ? 'Running sample cases…' : 'Grading submission…'} />}
    {result && <div className="prep-feedback space-y-3">
      <p role="status" className={`rounded-lg border px-3 py-2 text-sm font-semibold ${result.verdict === 'ACCEPTED' ? 'border-green-300 bg-green-50 text-green-800' : 'border-red-300 bg-red-50 text-red-700'}`}>
        {'samples' in result ? 'Sample run' : 'Submission'} · {scoreText(result)}
      </p>
      {result.compileOutput && <OutputBlock label="Compiler output" value={result.compileOutput} />}
      {result.runtimeMs != null && <p className="text-xs text-slate-600">Longest test: {result.runtimeMs} ms</p>}
      {'samples' in result && result.samples.map(entry => <div key={entry.sortOrder} className="rounded-lg border border-slate-200 p-3">
        <p className="mb-2 text-xs font-semibold">Sample {entry.sortOrder} · {verdictText(entry.verdict)}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <OutputBlock label="Your output" value={entry.output} />
          <OutputBlock label="Expected output" value={problem.samples.find(item => item.sortOrder === entry.sortOrder)?.expectedOutput ?? ''} />
        </div>
      </div>)}
    </div>}
  </div>;

  return (
    <section className={focused
      ? 'dsa-problem-workspace flex min-h-svh flex-col gap-2.5 px-2 py-2 sm:px-3 sm:py-3 lg:h-svh lg:min-h-0 lg:overflow-hidden'
      : 'space-y-3'}>
      {!focused && <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link className={`${linkClass} text-xs`} to={attemptId ? `/student/attempts/${attemptId}/coding` : returnTo}>
            <span aria-hidden="true">← </span>{attemptId ? 'Exam coding marks' : 'All coding problems'}
          </Link>
          {!focused && <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">{problem.title}</h1>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {countdown && <p role="timer" aria-label="Coding time remaining" className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm">{countdown.label}</p>}
          <button type="button" className={`${linkClass} rounded-md px-2 py-1 text-xs lg:hidden`}
            onClick={() => editorPanel.current?.focus()}>Jump to editor</button>
        </div>
      </header>}
      {countdown?.seconds === 0 && <Alert variant="info">Coding time has ended. Return to the coding section to view your result.</Alert>}
      <div ref={workspaceGrid} className={`grid gap-2.5 ${focused ? 'coding-workspace-grid lg:min-h-0 lg:flex-1' : 'items-start lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'}`}
        style={focused ? { '--problem-panel-size': `${problemPanelSize}%` } as CSSProperties : undefined}>
        <section aria-label="Problem workspace" className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white ${focused ? 'min-h-[58svh]' : 'lg:max-h-[calc(100svh-10rem)]'}`}>
          <PanelTabs variant="workspace" name="coding-problem" label="Problem workspace views" selected={selectedTab} onSelect={setSelectedTab}
            tabs={problemTabs} />
        </section>
        {focused && <div role="separator" aria-label="Resize problem and solution panels" aria-orientation="vertical"
          aria-valuemin={28} aria-valuemax={72} aria-valuenow={Math.round(problemPanelSize)} tabIndex={0}
          className="coding-horizontal-resizer hidden lg:flex" onPointerDown={startHorizontalResize}
          onKeyDown={moveHorizontalWithKeyboard}><span /></div>}
        <section ref={editorPanel} tabIndex={-1} aria-label="Solution workspace" className={`min-h-0 min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white ${focused ? 'flex min-h-[70svh] flex-col' : ''}`}>
          {focused && <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 pt-2 text-xs">
            <span className="rounded-t-md border-x border-t border-slate-200 bg-white px-3 py-2 font-mono font-semibold text-brand-700">Tab 1 <span className="ml-2 text-slate-600">{filenames[language]}</span></span>
            <span className="text-slate-600">{draftStatus || 'Local draft'}</span>
          </div>}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-2.5">
            <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className={focused ? 'sr-only' : undefined}>Language</span>
              <select className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm" disabled={!!pending} value={language}
                onChange={event => {
                  const next = event.target.value as Language;
                  setLanguage(next);
                  setCode(readDraft(next));
                  setDraftStatus('');
                  setResult(undefined);
                  setError('');
                }}>
                {(Object.keys(labels) as Language[]).map(lang => <option key={lang} value={lang}>{labels[lang]}</option>)}
              </select>
            </label>
            <div className="flex gap-2">
              <Button className={`w-auto! ${focused ? 'bg-slate-100! text-slate-900! hover:bg-slate-200!' : ''}`} variant="secondary" disabled={!!pending || codingLocked || !code.trim() || !(problem.samples.length || problem.hiddenTestCaseCount)}
                onClick={() => void evaluate('run')}>{pending === 'run' ? 'Running…' : 'Run'}</Button>
              <Button className={`w-auto! ${focused ? 'bg-green-600! text-white! hover:bg-green-500!' : ''}`} disabled={!!pending || codingLocked || !code.trim() || !(problem.samples.length || problem.hiddenTestCaseCount)}
                onClick={() => void evaluate('submit')}>{pending === 'submit' ? 'Submitting…' : 'Submit'}</Button>
            </div>
          </div>
          <div className={focused ? 'coding-editor-region min-h-48 flex-1' : undefined}>
          <SolutionEditor key={language} language={language} label={labels[language] + ' solution'} code={code} disabled={!!pending || codingLocked} fill={focused}
            onChange={next => {
              setCode(next);
              setResult(undefined);
              setError('');
              try {
                localStorage.setItem(keyFor(language), next);
                setDraftStatus('Draft saved on this device');
              } catch { setDraftStatus('Local draft saving unavailable'); }
            }} />
          </div>
          {focused ? <div role="separator" aria-label="Resize editor and test case panels" aria-orientation="horizontal"
            aria-valuemin={120} aria-valuemax={420} aria-valuenow={testDrawerSize} tabIndex={0}
            className="coding-vertical-resizer" onPointerDown={startVerticalResize}
            onKeyDown={moveVerticalWithKeyboard}><span /></div> : null}
          {focused ? <section aria-label="Test case drawer" className="coding-test-drawer flex min-h-0 flex-col border-t border-slate-200"
            style={{ '--test-drawer-height': `${testDrawerSize}px` } as CSSProperties}>
            <PanelTabs variant="workspace" name="coding-tests" label="Test case views" heading="Test Case" selected={testTab} onSelect={setTestTab}
              tabs={[
                { label: 'Sample', content: sample ? <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {problem.samples.map((entry, index) => <button type="button" key={entry.sortOrder} aria-pressed={sampleIndex === index}
                      className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium aria-pressed:bg-brand-50 aria-pressed:text-brand-700"
                      onClick={() => setSampleIndex(index)}>Case {entry.sortOrder}</button>)}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2"><OutputBlock label="Input" value={sample.input} /><OutputBlock label={focused ? 'Output' : 'Expected output'} value={sample.expectedOutput} /></div>
                </div> : <p className="text-sm text-slate-600">There are no sample cases for this problem.</p> },
                { label: 'Hidden', content: <p className="text-sm text-slate-600">Submit checks {problem.hiddenTestCaseCount} hidden cases. The results show how many tests passed.</p> },
                { label: 'Result', content: results },
              ]} />
          </section> : <>
            <div className="flex flex-wrap justify-between gap-2 border-y border-slate-200 px-4 py-2.5">
              <h2 className="text-sm font-semibold">Results</h2>
              <p className="text-xs text-slate-600">{draftStatus || 'Drafts are stored on this device'}</p>
            </div>
            <div className="p-4">{results}</div>
          </>}
        </section>
      </div>
    </section>
  );
}

