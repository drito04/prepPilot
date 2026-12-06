import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { finishCoding, getAttempt, startCoding, type AptitudeAttempt } from '../api/aptitude';
import { request } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { linkClass } from '../components/linkStyles';
import { useCodingCountdown } from '../hooks/useCodingCountdown';

interface Score { problemId: string; title: string; maxMarks: number; bestMarks: number | null }

export function AttemptCoding() {
  const { attemptId = '' } = useParams();
  return <CodingSection key={attemptId} attemptId={attemptId} />;
}

function CodingSection({ attemptId }: { attemptId: string }) {
  const [attempt, setAttempt] = useState<AptitudeAttempt>();
  const [scores, setScores] = useState<Score[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const countdown = useCodingCountdown(attempt);
  const resultPath = `/student/aptitude/attempts/${attemptId}`;

  useEffect(() => {
    let active = true;
    getAttempt(attemptId).then(
      (data) => { if (active) setAttempt(data); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [attemptId]);

  useEffect(() => {
    if (attempt?.phase !== 'CODING') return;
    let active = true;
    request<Score[]>(`/api/attempts/${attemptId}/coding`).then(
      (data) => { if (active) setScores(data); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [attempt?.phase, attemptId]);

  useEffect(() => {
    if (countdown?.seconds !== 0 || busy) return;
    let active = true;
    getAttempt(attemptId).then(
      (data) => { if (active) setAttempt(data); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [attemptId, countdown?.seconds, busy]);

  async function update(operation: (id: string) => Promise<AptitudeAttempt>) {
    setBusy(true);
    setError('');
    try {
      setAttempt(await operation(attemptId));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (attempt?.phase === 'FINISHED' || attempt?.phase === 'APTITUDE') return <Navigate replace to={resultPath} />;
  if (!attempt) return error ? <Alert variant="error">{error}</Alert> : <p role="status">Loading coding section…</p>;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Coding section</h1>
      {error && <Alert variant="error">{error}</Alert>}
      {attempt.phase === 'CODING_READY' ? (
        <div className="max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <p>Aptitude is complete. Your {attempt.codingDurationSeconds / 60}-minute coding timer starts when you click <strong>Start coding</strong>.</p>
          <Button className="w-auto!" disabled={busy} onClick={() => void update(startCoding)}>Start coding</Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <span role="timer" aria-label="Coding time remaining" className="rounded bg-slate-200 px-3 py-2 font-mono">{countdown?.label}</span>
            <Button className="w-auto!" disabled={busy} onClick={() => {
              if (countdown?.seconds === 0 || window.confirm('Finish the coding section and submit this test?')) {
                void update(countdown?.seconds === 0 ? getAttempt : finishCoding);
              }
            }}>{countdown?.seconds === 0 ? 'Check result' : 'Finish coding and submit'}</Button>
          </div>
          <p className="text-sm text-slate-600">{attempt.assigned
            ? 'Submit each solution for review before finishing the section.'
            : 'Submit each solution to save its marks before finishing the section.'}</p>
          {scores && <ul className="divide-y divide-slate-200">
            {scores.map((item) => <li key={item.problemId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              {countdown?.seconds ? <Link className={linkClass} to={`/student/attempts/${attemptId}/coding/${item.problemId}`}>{item.title}</Link> : <span>{item.title}</span>}
              <span>{item.bestMarks == null ? `${item.maxMarks} marks available` : `${item.bestMarks} / ${item.maxMarks} marks`}</span>
            </li>)}
          </ul>}
        </>
      )}
    </section>
  );
}

