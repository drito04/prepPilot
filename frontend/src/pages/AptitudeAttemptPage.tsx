import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import {
  getAttempt, submitAttempt, updateQuestion,
  type AptitudeAttempt, type QuestionAction, type QuestionStatus,
} from '../api/aptitude';
import { Alert } from '../components/Alert';
import { AptitudeCalculator } from '../components/AptitudeCalculator';
import { Button } from '../components/Button';
import { linkClass } from '../components/linkStyles';

const statuses: Record<QuestionStatus, { label: string; style: string }> = {
  ANSWERED: { label: 'Answered', style: 'border-green-300 bg-green-100 text-green-900' },
  UNANSWERED: { label: 'Unanswered', style: 'border-red-300 bg-red-100 text-red-900' },
  MARKED_FOR_REVIEW: { label: 'Marked for review', style: 'border-purple-300 bg-purple-100 text-purple-900' },
  UNSEEN: { label: 'Unseen', style: 'border-slate-300 bg-white text-slate-800' },
};

function receivedAttempt(attempt: AptitudeAttempt) {
  return { attempt, receivedAt: performance.now() };
}

export function AptitudeAttemptPage() {
  const { attemptId = '' } = useParams();
  return <Attempt key={attemptId} id={attemptId} />;
}

function Attempt({ id }: { id: string }) {
  const [snapshot, setSnapshot] = useState<{ attempt: AptitudeAttempt; receivedAt: number } | null>(null);
  const [current, setCurrent] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadVersion, setLoadVersion] = useState(0);

  const attempt = snapshot?.attempt;
  const question = attempt?.questions[current];
  const progress = attempt?.progress[current];
  const active = attempt?.phase === 'APTITUDE';
  const remaining = snapshot && active
    ? Math.max(0, Math.ceil((Date.parse(snapshot.attempt.expiresAt) - Date.parse(snapshot.attempt.serverTime)
      - Math.max(0, tick - snapshot.receivedAt)) / 1000))
    : 0;

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        let result = await getAttempt(id);
        if (!mounted) return;
        const first = result.progress[0];
        if (result.phase === 'APTITUDE' && first?.status === 'UNSEEN') {
          result = await updateQuestion(id, first.questionId, { action: 'VISIT' })
            .catch(() => getAttempt(id));
        }
        if (mounted) setSnapshot(receivedAttempt(result));
      } catch (failure) {
        if (mounted) setError((failure as Error).message);
      }
    }
    void load();
    return () => { mounted = false; };
  }, [id, loadVersion]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setTick(performance.now()), 250);
    return () => window.clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (!active || remaining > 0 || busy) return;
    let mounted = true;
    const timer = window.setTimeout(() => {
      getAttempt(id).then(
        (result) => { if (mounted) setSnapshot(receivedAttempt(result)); },
        (failure: Error) => { if (mounted) setError(failure.message); },
      );
    }, 300);
    return () => { mounted = false; window.clearTimeout(timer); };
  }, [id, active, remaining, busy, snapshot]);

  if (!attempt) {
    return error
      ? <div className="space-y-4"><Alert variant="error">{error}</Alert><Button onClick={() => {
          setError('');
          setLoadVersion((version) => version + 1);
        }}>Retry</Button></div>
      : <p role="status">Loading attempt…</p>;
  }

  if (attempt.phase === 'CODING_READY' || attempt.phase === 'CODING') {
    return <Navigate replace to={`/student/attempts/${attempt.attemptId}/coding`} />;
  }
  if (!active) {
    return (
      <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold">{attempt.status === 'EXPIRED' ? 'Time is up' : 'Test submitted'}</h1>
        {attempt.score == null ? <p>Your marks will be available after the admin reviews and releases them.</p> : (
          <><p className="text-sm text-slate-600">Score</p>
          <p className="text-4xl font-bold tabular-nums text-brand-700">{attempt.score} / {attempt.maxScore}</p></>
        )}
        <Link className={linkClass} to={attempt.assigned ? '/student/assigned-tests' : attempt.examType === 'TEST' ? '/student/aptitude?section=test' : '/student/aptitude'}>
          {attempt.examType === 'TEST' ? 'Back to tests' : 'Back to practice'}
        </Link>
      </section>
    );
  }
  if (!question || !progress) return <Alert variant="error">This attempt has no questions.</Alert>;

  const fillIn = question.questionType === 'FILL_IN';
  const selected = drafts[question.id] ?? (fillIn ? progress.answerText : progress.selectedOptionId) ?? '';
  const disabled = busy || remaining === 0;
  const seconds = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;

  async function run(operation: () => Promise<AptitudeAttempt>) {
    setBusy(true);
    setError('');
    try {
      const result = await operation();
      setSnapshot(receivedAttempt(result));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function visit(result: AptitudeAttempt, index: number) {
    const target = result.progress[index];
    if (result.status === 'IN_PROGRESS' && target?.status === 'UNSEEN') {
      result = await updateQuestion(id, target.questionId, { action: 'VISIT' });
    }
    setCurrent(index);
    return result;
  }

  function changeQuestion(index: number) {
    if (!attempt) return;
    if (attempt.progress[index]?.status === 'UNSEEN') {
      void run(() => visit(attempt, index));
    } else {
      setCurrent(index);
    }
  }

  function act(action: QuestionAction, advance = false) {
    const questionId = question?.id;
    if (!questionId) return;
    void run(async () => {
      const result = await updateQuestion(id, questionId, action);
      if (action.action === 'SAVE' || action.action === 'CLEAR') {
        setDrafts((previous) => {
          const updated = { ...previous };
          delete updated[questionId];
          return updated;
        });
      }
      if (advance && current + 1 < result.questions.length) {
        setSnapshot(receivedAttempt(result));
        const next = result.progress[current + 1];
        if (next?.status === 'UNSEEN') return visit(result, current + 1);
        setCurrent(current + 1);
      }
      return result;
    });
  }

  return (
    <section className="space-y-4">
      {attempt.codingMax > 0 && <p className="text-sm text-slate-600">Aptitude comes first. Coding opens after you finish this section.</p>}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{attempt.examType === 'PRACTICE' ? 'Aptitude practice' : 'Aptitude test'}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <AptitudeCalculator />
          <span role="timer" aria-label="Time remaining" className="rounded-md bg-slate-200 px-3 py-2 font-mono font-semibold">
            {seconds}
          </span>
          <Button className="w-auto!" disabled={disabled} onClick={() => {
            if (window.confirm(attempt.codingMax ? 'Finish aptitude? You can start coding next.' : 'Submit this attempt? Only saved answers will be graded.')) {
              void run(() => submitAttempt(id));
            }
          }}>{attempt.codingMax > 0 ? 'Finish aptitude' : 'Submit test'}</Button>
        </div>
      </header>

      {error && <Alert variant="error">{error} {remaining === 0 &&
        <button type="button" className={linkClass} onClick={() => void run(() => getAttempt(id))}>Check result again</button>}
      </Alert>}

      <div className="grid items-start gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside aria-label="Question navigator" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="border-b border-slate-200 pb-3 text-lg font-semibold">{attempt.candidateName}</p>
          <h2 className="text-sm font-semibold">Question navigator</h2>
          <div className="grid grid-cols-5 gap-2">
            {attempt.progress.map((item, index) => (
              <button key={item.questionId} type="button" title={statuses[item.status].label}
                aria-label={`Question ${item.number}, ${statuses[item.status].label}`}
                aria-current={current === index ? 'step' : undefined}
                disabled={disabled}
                onClick={() => changeQuestion(index)}
                className={`aspect-square rounded-md border text-sm font-medium disabled:opacity-60 ${statuses[item.status].style} ${current === index ? 'ring-2 ring-brand-600' : 'hover:ring-2 hover:ring-slate-300'}`}>
                {item.number}
              </button>
            ))}
          </div>
          <ul className="space-y-2 border-t border-slate-200 pt-3 text-xs">
            {Object.values(statuses).map(({ label, style }) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-3 rounded border ${style}`} />{label}
              </li>
            ))}
          </ul>
        </aside>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <p className="text-sm font-semibold text-brand-700">Question {progress.number} of {attempt.questions.length}</p>
          <fieldset disabled={disabled} className="mt-4 space-y-3">
            <legend className="mb-4 text-lg font-semibold sm:text-xl">{question.statement}</legend>
            {fillIn ? (
              <label className="block space-y-2 text-sm font-medium">Your answer
                <input type="text" maxLength={500} value={selected} autoComplete="off"
                  onChange={(event) => {
                    const value = event.target.value;
                    setDrafts((previous) => ({ ...previous, [question.id]: value }));
                  }}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
              </label>
            ) : question.options.map((option, index) => (
              <label key={option.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${selected === option.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                <input type="radio" name={question.id} checked={selected === option.id}
                  onChange={() => setDrafts((previous) => ({ ...previous, [question.id]: option.id }))}
                  className="size-4 accent-brand-600" />
                <span className="text-sm font-semibold text-slate-500">{String.fromCharCode(65 + index)}.</span>
                <span>{option.body}</span>
              </label>
            ))}
          </fieldset>
          <div className="mt-7 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
            <Button className="w-auto! sm:mr-auto" variant="secondary" disabled={disabled || current === 0}
              onClick={() => changeQuestion(current - 1)}>Previous</Button>
            <Button className="w-auto!" variant="secondary" disabled={disabled}
              onClick={() => act({ action: progress.markedForReview ? 'UNMARK_FOR_REVIEW' : 'MARK_FOR_REVIEW' })}>
              {progress.markedForReview ? 'Unmark review' : 'Mark for review'}
            </Button>
            <Button className="w-auto!" variant="secondary" disabled={disabled || !selected}
              onClick={() => act({ action: 'CLEAR' })}>Clear</Button>
            <Button className="w-auto!" disabled={disabled || !selected.trim()}
              onClick={() => act(fillIn ? { action: 'SAVE', answerText: selected } : { action: 'SAVE', optionId: selected }, true)}>
              {current + 1 === attempt.questions.length ? 'Save answer' : 'Save & next'}
            </Button>
          </div>
        </article>
      </div>
    </section>
  );
}

