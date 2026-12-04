import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { request } from '../api/client';
import { linkClass } from '../components/linkStyles';

interface Score { problemId: string; title: string; maxMarks: number; bestMarks: number }
export function AttemptCoding() {
  const { attemptId } = useParams();
  const [scores, setScores] = useState<Score[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    request<Score[]>('/api/attempts/' + attemptId + '/coding')
      .then(rows => { if (current) setScores(rows); })
      .catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [attemptId]);
  if (error) return <p role="alert">{error}</p>;
  if (!scores) return <p>Loading exam marks…</p>;
  const total = scores.reduce((sum, p) => sum + Math.round(p.bestMarks * 100), 0) / 100;
  return <section className="space-y-4"><Link className={linkClass} to={'/student/aptitude/attempts/' + attemptId}>Return to exam</Link><h1 className="text-2xl font-semibold">Coding section</h1>
    {scores.length ? <><p>Best marks earned: {total} / {scores.reduce((sum,p) => sum + p.maxMarks, 0)}</p>
      <ul>{scores.map(p => <li key={p.problemId} className="border-b py-3">
        <Link className={linkClass} to={'/student/attempts/' + attemptId + '/coding/' + p.problemId}>{p.title}</Link>
        <span className="ml-4">{p.bestMarks} / {p.maxMarks}</span></li>)}</ul></> : <p>No coding problems assigned.</p>}
  </section>;
}
