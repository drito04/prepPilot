import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getResume } from '../../api/resume';
import { ApiError } from '../../api/client';
import type { ResumeResponse } from '../../api/resumeTypes';

type CardState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; resume: ResumeResponse };

export function ResumeDashboardCard() {
  const [state, setState] = useState<CardState>({
    status: 'loading',
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getResume()
      .then((resume) => {
        if (cancelled) return;

        setState({
          status: 'ready',
          resume,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        setState({
          status: 'error',
          message:
            error instanceof ApiError
              ? error.message
              : 'Could not load resume information.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  }

  const primaryClass =
    'inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700';

  const secondaryClass =
    'inline-flex items-center justify-center rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-gray-50';

  return (
    <section className="space-y-5 rounded-xl border bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            My Resume
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Create and manage your professional resume
            for campus placements.
          </p>
        </div>

        {state.status === 'ready' && (
          <span
            className={
              state.resume.exists
                ? 'rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700'
                : 'rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700'
            }
          >
            {state.resume.exists
              ? 'Created'
              : 'Not Created'}
          </span>
        )}
      </div>

      {state.status === 'loading' && (
        <p
          role="status"
          className="text-sm text-slate-500"
        >
          Loading resume information...
        </p>
      )}

      {state.status === 'error' && (
        <div className="space-y-3">
          <p
            role="alert"
            className="text-sm text-red-600"
          >
            {state.message}
          </p>

          <button
            type="button"
            onClick={retry}
            className={secondaryClass}
          >
            Try Again
          </button>
        </div>
      )}

      {state.status === 'ready' &&
        !state.resume.exists && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              You have not created your resume yet.
              Build your resume to get started with
              placement preparation.
            </p>

            <Link
              to="/student/resume"
              className={primaryClass}
            >
              Create Resume
            </Link>
          </div>
        )}

      {state.status === 'ready' &&
        state.resume.exists && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Resume Version
                </p>

                <p className="mt-1 text-xl font-semibold text-slate-900">
                  {state.resume.version}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Last Updated
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {state.resume.updatedAt
                    ? new Date(
                        state.resume.updatedAt
                      ).toLocaleString()
                    : 'Not available'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/student/resume"
                className={primaryClass}
              >
                Edit Resume
              </Link>

              <Link
                to="/student/resume?view=preview"
                className={secondaryClass}
              >
                View Resume
              </Link>

              <Link
                to="/student/resume?view=download"
                className={secondaryClass}
              >
                Download PDF
              </Link>
            </div>
          </>
        )}
    </section>
  );
}
