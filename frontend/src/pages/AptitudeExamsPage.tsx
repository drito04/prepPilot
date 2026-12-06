import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { listExams, markAssignmentRead, startExam, type AptitudeExam } from '../api/aptitude';
import { campusProfile } from '../api/campus';
import { enterAssessmentFullscreen, leaveAssessmentFullscreen } from '../lib/assessmentFullscreen';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { PageTitle } from '../components/PageTitle';

export function AptitudeExamsPage({ assignedOnly = false }: { assignedOnly?: boolean }) {
  const [exams, setExams] = useState<AptitudeExam[] | null>(null);
  const [profileComplete, setProfileComplete] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([listExams(), campusProfile()]).then(
      ([items, profile]) => { if (active) { setExams(items); setProfileComplete(profile.complete); } },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!assignedOnly) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [assignedOnly]);

  const visible = exams?.filter((exam) => Boolean(exam.assigned) === assignedOnly);

  async function acknowledge(id: string) {
    try {
      await markAssignmentRead(id);
      setExams((items) => items?.map((exam) => exam.id === id ? { ...exam, notificationUnread: false } : exam) ?? null);
      window.dispatchEvent(new Event('assignment-read'));
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  async function openExam(exam: AptitudeExam) {
    setStarting(exam.id);
    setError('');
    if (exam.assigned) {
      try {
        await enterAssessmentFullscreen();
      } catch {
        setError('Open this page in a browser tab that allows fullscreen to start the assigned test.');
        setStarting(null);
        return;
      }
    }
    try {
      const attempt = await startExam(exam.id);
      navigate(`/student/aptitude/attempts/${attempt.attemptId}`);
    } catch (failure) {
      if (exam.assigned) leaveAssessmentFullscreen();
      setError((failure as Error).message);
    } finally {
      setStarting(null);
    }
  }

  return (
    <section className="space-y-6">
      <PageTitle title={assignedOnly ? 'Assigned tests' : 'Aptitude tests'} description={assignedOnly
        ? 'Check your scheduled assessments and start when they open.'
        : 'Choose a built-in test. Each test allows one timed attempt.'} />
      {error && <Alert variant="error">{error}</Alert>}
      {profileComplete === false && <Alert variant="info">Complete your <Link to="/student/profile" className="underline">student profile</Link> to start a test.</Alert>}
      {!exams && !error && <p role="status">Loading practice tests…</p>}
      {visible?.length === 0 && <p>{assignedOnly ? 'No tests have been assigned to you.' : 'No practice tests are available.'}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible?.map((exam) => (
          <article key={exam.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">{exam.title}</h2>
            {exam.scheduledAt && <p className="text-sm font-medium text-brand-700">Scheduled for {new Date(exam.scheduledAt).toLocaleString()}</p>}
            {exam.closesAt && <p className="text-sm text-slate-600">Closes {new Date(exam.closesAt).toLocaleString()}</p>}
            {exam.notificationUnread && <Alert variant="info">New assessment scheduled.{' '}
              <button type="button" className="underline" onClick={() => void acknowledge(exam.id)}>Mark as read</button>
            </Alert>}
            <p className="text-sm text-slate-600">{exam.questionCount} questions · {exam.durationSeconds / 60} min aptitude{exam.codingDurationSeconds > 0 && ` + ${exam.codingDurationSeconds / 60} min coding`}</p>
            {exam.attempt ? (
              <>
                {exam.attempt.status === 'IN_PROGRESS' ? (
                  <p className="text-sm text-slate-600">In progress</p>
                ) : (
                  <p className="rounded-md bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">
                    {exam.attempt.status === 'SUBMITTED' ? 'Submitted' : 'Time expired'} · {exam.attempt.score == null ? 'Awaiting review' : `Score ${exam.attempt.score} / ${exam.maxScore}`}
                  </p>
                )}
                <Link className="rounded-md border border-slate-300 px-4 py-2 text-center text-sm font-medium hover:bg-slate-100"
                  to={`/student/aptitude/attempts/${exam.attempt.id}`}>
                  {exam.attempt.status === 'IN_PROGRESS' ? 'Resume test' : 'View result'}
                </Link>
              </>
            ) : (
              <Button disabled={starting !== null || profileComplete !== true ||
                Boolean(exam.scheduledAt && Date.parse(exam.scheduledAt) > clock) ||
                Boolean(exam.closesAt && Date.parse(exam.closesAt) <= clock)} onClick={() => void openExam(exam)}>
                {starting === exam.id ? 'Opening…' : exam.closesAt && Date.parse(exam.closesAt) <= clock ? 'Closed' :
                  exam.scheduledAt && Date.parse(exam.scheduledAt) > clock ? 'Scheduled' : 'Start test'}
              </Button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

