import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { request } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Loading } from '../components/Loading';
import { linkClass } from '../components/linkStyles';
import { codingProblemSlugs, twoSumProblemId } from '../lib/codingPaths';
import { PracticePage } from './PracticePage';

type State = { problemId: string | null; error?: string };

function ResolveProblem({ slug }: { slug: string }) {
  const [state, setState] = useState<State>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    request<{ id: string; title: string }[]>('/api/coding-problems').then(problems => {
      if (!active) return;
      const match = [...codingProblemSlugs(problems)].find(([, value]) => value === slug);
      setState({ problemId: match?.[0] ?? null });
    }).catch((error: Error) => {
      if (active) setState({ problemId: null, error: error.message });
    });
    return () => { active = false; };
  }, [attempt, slug]);

  if (!state) return <Loading label="Finding coding problem…" />;
  if (state.problemId) return <PracticePage resolvedProblemId={state.problemId} focused />;
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h1 className="text-xl font-bold">{state.error ? 'Could not open the problem' : 'Problem unavailable'}</h1>
      {state.error && <Alert variant="error">{state.error}</Alert>}
      {state.error && <Button className="w-auto!" onClick={() => { setState(undefined); setAttempt(value => value + 1); }}>Try again</Button>}
      <p><Link className={linkClass} to="/student/practice">Browse coding problems</Link></p>
    </section>
  );
}

export function DsaPracticePage() {
  const { slug = '' } = useParams();
  if (slug === 'two-sum') return <PracticePage resolvedProblemId={twoSumProblemId} focused />;
  return <ResolveProblem key={slug} slug={slug} />;
}
