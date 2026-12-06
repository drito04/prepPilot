import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { request } from '../api/client';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { PageTitle } from '../components/PageTitle';

interface Summary { id: string; exam: string; student: string; released: boolean }
interface Review {
  aptitude: { question: string; answer: string | null; expected: string }[];
  aptitudeMarks: number;
  tabSwitches: { section: string; recordedAt: string }[];
  deduction: number;
  coding: {
    id: string; title: string; statement: string; maxMarks: number; marks: number | null; feedback: string | null;
    examples: { input: string; expectedOutput: string; hidden: boolean }[];
    submissions: { language: string; sourceCode: string; verdict: string; passed: number; total: number; submittedAt: string }[];
  }[];
  total: number | null;
  released: boolean;
}

const api = '/api/admin/assessment-reviews';
const panel = 'space-y-3 rounded-xl border border-slate-200 bg-white p-4';
const code = 'overflow-x-auto whitespace-pre-wrap break-words rounded bg-slate-100 p-3 text-sm';

export function AssessmentReviewsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get('attempt');
  const [items, setItems] = useState<Summary[]>();
  const [loaded, setLoaded] = useState<{ id: string; review: Review }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const review = loaded?.id === id ? loaded?.review : undefined;

  useEffect(() => {
    let current = true;
    request<Summary[]>(api).then((data) => { if (current) setItems(data); })
      .catch((failure: Error) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    let current = true;
    request<Review>(`${api}/${id}`).then((data) => { if (current) setLoaded({ id, review: data }); })
      .catch((failure: Error) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [id]);

  async function release(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !review || !window.confirm('Release the marks to this student?')) return;
    setBusy(true);
    setError('');
    const fields = new FormData(event.currentTarget);
    const grades = review.coding.map((problem) => ({
      problemId: problem.id,
      marks: Number(fields.get(`marks-${problem.id}`)),
      feedback: String(fields.get(`feedback-${problem.id}`) ?? '').trim(),
    }));
    try {
      await request<number>(`${api}/${id}/release`, { method: 'PUT', body: { grades, deduction: Number(fields.get('deduction') ?? 0) } });
      setItems((rows) => rows?.map((row) => row.id === id ? { ...row, released: true } : row));
      setLoaded({ id, review: await request<Review>(`${api}/${id}`) });
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5">
      <PageTitle title="Assessment reviews" description="Review submitted solutions, assign coding marks, and release the total to the student." />
      {error && <Alert variant="error">{error}</Alert>}
      <label className="block space-y-1 text-sm font-semibold">Submitted assessment
        <select className="block w-full rounded border border-slate-300 bg-white p-2" value={id ?? ''} disabled={busy}
          onChange={(event) => {
            setError('');
            setParams(event.target.value ? { attempt: event.target.value } : {});
          }}>
          <option value="">{items?.length === 0 ? 'No submitted assessments' : 'Select a student submission'}</option>
          {items?.map((item) => <option key={item.id} value={item.id}>
            {item.student} · {item.exam} · {item.released ? 'Released' : 'Awaiting review'}
          </option>)}
        </select>
      </label>
      {id && !review && !error && <p role="status">Loading submission…</p>}
      {review && <form key={id} onSubmit={(event) => void release(event)} className="space-y-4">
        <section className={panel}>
          <h2 className="font-semibold">Assessment interruptions ({review.tabSwitches.length})</h2>
          {review.tabSwitches.length === 0 ? <p className="text-sm text-slate-600">No window or tab switches recorded.</p> : <>
            <ul className="max-h-40 list-disc overflow-auto pl-5 text-sm">
              {review.tabSwitches.map((event, index) => <li key={index}>
                {event.section === 'APTITUDE' ? 'Aptitude' : 'Coding'} · {new Date(event.recordedAt).toLocaleString()}
              </li>)}
            </ul>
            {review.released ? <p className="text-sm">Marks deducted: {review.deduction}</p> :
              <FormField label="Marks to deduct (optional)" name="deduction" type="number" min={0} step="0.01"
                disabled={busy} defaultValue={0} />}
          </>}
        </section>
        <details className={panel}>
          <summary className="cursor-pointer font-semibold">Aptitude · {review.aptitudeMarks} / {review.aptitude.length}</summary>
          {review.aptitude.map((answer, index) => <div className="border-t border-slate-200 pt-2 text-sm" key={index}>
            <p className="font-medium">{answer.question}</p>
            <p>Student answer: {answer.answer ?? 'Unanswered'}</p>
            <p>Correct answer: {answer.expected}</p>
          </div>)}
        </details>
        {review.coding.map((problem) => <section key={problem.id} className={panel}>
          <h2 className="font-semibold">{problem.title}</h2>
          <details><summary className="cursor-pointer text-sm font-medium">Problem and expected outputs</summary>
            <p className="mt-2 whitespace-pre-wrap text-sm">{problem.statement}</p>
            {problem.examples.map((example, index) => <div className="mt-2 text-sm" key={index}>
              <p>{example.hidden ? 'Hidden case' : 'Sample'} {index + 1}</p>
              <pre className={code}>{example.input}</pre>
              <p>Expected output</p><pre className={code}>{example.expectedOutput}</pre>
            </div>)}
          </details>
          {problem.submissions.length === 0 && <p className="text-sm text-slate-600">No solution submitted.</p>}
          {problem.submissions.map((submission, index) => <details open={index === 0} key={index}>
            <summary className="cursor-pointer text-sm font-medium">
              {submission.language} · {submission.verdict} · {submission.passed}/{submission.total} checks · {new Date(submission.submittedAt).toLocaleString()}
            </summary>
            <pre className={code}>{submission.sourceCode}</pre>
          </details>)}
          <FormField label={`Coding marks for ${problem.title} (out of ${problem.maxMarks})`} name={`marks-${problem.id}`}
            required type="number" min={0} max={problem.maxMarks} step="0.01" disabled={review.released || busy}
            defaultValue={problem.marks ?? ''} />
          <label className="block space-y-1 text-sm">Feedback on correctness or efficiency (optional)
            <textarea name={`feedback-${problem.id}`} disabled={review.released || busy} maxLength={2000}
              defaultValue={problem.feedback ?? ''} className="block w-full rounded border border-slate-300 p-2" />
          </label>
        </section>)}
        {review.released ? <Alert variant="success">Marks released. Final score: {review.total}.</Alert>
          : <Button type="submit" className="w-auto!" disabled={busy}>Release marks</Button>}
      </form>}
    </section>
  );
}
