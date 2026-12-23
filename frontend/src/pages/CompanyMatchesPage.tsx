import { useState } from 'react';
import { Link } from 'react-router';
import { matchCompanies, type MatchingResult } from '../api/companyMatching';

export function CompanyMatchesPage() {
  const [result, setResult] = useState<MatchingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function match() {
    setBusy(true); setError(''); setResult(null);
    try { setResult(await matchCompanies()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not match companies.'); }
    finally { setBusy(false); }
  }
  return <section className="grid gap-6">
    <header><h1 className="text-2xl font-bold">Your top company matches</h1>
      <p className="mt-2 text-slate-600">Find up to five companies using your saved resume and completed assessments. Each company appears once, with its best matching role.</p>
      <Link className="text-brand-600 underline" to="/student/resume">Update your resume</Link>
    </header>
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="mb-3 text-sm text-slate-600">Matches combine resume alignment (80%) and available performance evidence (20%). Without assessment evidence, only your resume is used. Scores indicate relative alignment, not a hiring probability.</p>
      <button className="rounded-lg bg-brand-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy} onClick={match}>{busy ? 'Matching companies…' : 'Find my matches'}</button>
      {busy && <p role="status" className="mt-3">Comparing active roles. The first request may take longer while the model loads.</p>}
    </div>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {result && <>
      <p className="text-sm text-slate-600">Resume version {result.resumeVersion} · {result.performance.assessmentCount} completed assessments used.
        {result.performance.aptitude === null && result.performance.coding === null && ' No assessment evidence yet; these matches use your resume only.'}</p>
      {result.matches.length === 0 && <p>No active job descriptions yet. Your placement administrator can add company roles.</p>}
      {result.matches.length > 0 && result.matches.length < 5 && <p>Only {result.matches.length} distinct companies are currently available.</p>}
      <ol className="grid gap-4">{result.matches.map((job, index) => <li key={job.id} className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap justify-between gap-2"><div><h2 className="text-xl font-semibold">{index + 1}. {job.company}</h2><p>{job.title}</p></div><strong className="text-xl text-brand-600">{job.score.toFixed(1)} / 100</strong></div>
        <dl className="my-4 flex flex-wrap gap-6 text-sm">
          <div><dt>Resume alignment</dt><dd>{job.resumeScore.toFixed(1)}</dd></div>
          <div><dt>Skill coverage</dt><dd>{job.skillScore === null ? 'No recognized skills in role' : job.skillScore.toFixed(1)}</dd></div>
          <div><dt>Semantic similarity</dt><dd>{job.semanticScore.toFixed(1)}</dd></div>
          <div><dt>Performance</dt><dd>{job.performanceScore === null ? 'Not available' : job.performanceScore.toFixed(1)}</dd></div>
        </dl>
        <p><strong>Matched skills:</strong> {job.matchedSkills.join(', ') || 'None detected'}</p>
        <p className="mt-2"><strong>Required skills to strengthen:</strong> {job.missingRequiredSkills.join(', ') || 'No detected gaps'}</p>
        {job.missingPreferredSkills.length > 0 && <p className="mt-2"><strong>Preferred skills to strengthen:</strong> {job.missingPreferredSkills.join(', ')}</p>}
        <details className="mt-4"><summary className="cursor-pointer">Job description</summary><p className="mt-2 whitespace-pre-wrap">{job.description}</p></details>
      </li>)}</ol>
    </>}
  </section>;
}
