import { useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth';
import { ApiError } from '../api/client';
import { getResume, saveResume } from '../api/resume';
import {
  createEmptyResume,
  type ResumeData,
  type ResumeResponse,
} from '../api/resumeTypes';
import { ResumeForm } from '../components/resume/ResumeForm';
import { Alert } from '../components/Alert';
import { Loading } from '../components/Loading';
import { PageTitle } from '../components/PageTitle';

function normalizeResume(
  response: ResumeResponse,
  fullName: string,
  email: string
): ResumeData {
  const empty = createEmptyResume(fullName, email);
  const saved = response.resumeData;

  if (!response.exists) {
    return empty;
  }

  return {
    personalDetails: {
      fullName: saved.personalDetails?.fullName ?? fullName,
      email: saved.personalDetails?.email ?? email,
      phone: saved.personalDetails?.phone ?? '',
      location: saved.personalDetails?.location ?? '',
      linkedin: saved.personalDetails?.linkedin ?? '',
      github: saved.personalDetails?.github ?? '',
      portfolio: saved.personalDetails?.portfolio ?? '',
    },
    summary: saved.summary ?? '',
    education: saved.education ?? [],
    skills: saved.skills ?? [],
    experience: saved.experience ?? [],
    projects: saved.projects ?? [],
    certifications: saved.certifications ?? [],
    achievements: saved.achievements ?? [],
    languages: saved.languages ?? [],
  };
}

export function ResumePage() {
  const { user } = useAuth();

  const fullName = user?.fullName ?? '';
  const email = user?.email ?? '';

  const [data, setData] = useState<ResumeData>(
    () => createEmptyResume(fullName, email)
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [success, setSuccess] = useState('');
  const [version, setVersion] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getResume()
      .then((response) => {
        if (cancelled) return;

        setData(normalizeResume(response, fullName, email));
        setVersion(response.version);
        setUpdatedAt(response.updatedAt);
        setDirty(false);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        setLoadError(
          error instanceof ApiError
            ? error.message
            : 'Could not load your resume.'
        );

        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fullName, email, attempt]);

  function retry() {
    setLoading(true);
    setLoadError('');
    setAttempt((current) => current + 1);
  }

  function handleChange(next: ResumeData) {
    setData(next);
    setDirty(true);
    setSuccess('');
    setSaveError('');
  }

  async function handleSave() {
    if (saving) return;

    setSaving(true);
    setSaveError('');
    setSuccess('');

    try {
      const response = await saveResume(data);

      setData(normalizeResume(response, fullName, email));
      setVersion(response.version);
      setUpdatedAt(response.updatedAt);
      setDirty(false);
      setSuccess('Your resume has been saved successfully.');
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        const details = error.details
          .map((detail) => `${detail.field}: ${detail.message}`)
          .join('; ');

        setSaveError(
          details
            ? `${error.message} - ${details}`
            : error.message
        );
      } else {
        setSaveError('Could not save your resume. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageTitle
        title="My Resume"
        description="Create, manage and improve your professional resume."
      />

      {loading && <Loading label="Loading your resume..." />}

      {!loading && loadError && (
        <div className="space-y-3">
          <Alert variant="error">{loadError}</Alert>

          <button
            type="button"
            onClick={retry}
            className="rounded-lg border px-4 py-2 text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      )}

      {!loading && !loadError && (
        <>
          <section className="rounded-xl border p-5 shadow-sm">
            <h2 className="text-xl font-semibold">
              Resume Builder
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Complete the sections relevant to your background.
              Optional sections may be left empty.
            </p>

            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                {version > 0
                  ? `Saved version: ${version}`
                  : 'New resume'}
              </span>

              {dirty && (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">
                  Unsaved changes
                </span>
              )}
            </div>

            {updatedAt && (
              <p className="mt-3 text-xs text-gray-500">
                Last saved: {new Date(updatedAt).toLocaleString()}
              </p>
            )}
          </section>

          {success && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
            >
              {success}
            </div>
          )}

          {saveError && (
            <Alert variant="error">{saveError}</Alert>
          )}

          <ResumeForm
            data={data}
            onChange={handleChange}
            onSave={handleSave}
            saving={saving}
          />

          {success && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800"
            >
              {success}
            </div>
          )}

          {saveError && (
            <Alert variant="error">{saveError}</Alert>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <section className="rounded-xl border p-5">
              <h2 className="font-semibold">Resume Preview</h2>
              <p className="mt-2 text-sm text-gray-500">
                Professional resume preview and PDF download.
              </p>
              <p className="mt-3 text-xs text-gray-500">
                Coming soon
              </p>
            </section>

            <section className="rounded-xl border p-5">
              <h2 className="font-semibold">Company Analysis</h2>
              <p className="mt-2 text-sm text-gray-500">
                Analyze your resume for any company and job role.
              </p>
              <p className="mt-3 text-xs text-gray-500">
                Coming soon
              </p>
            </section>

            <section className="rounded-xl border p-5">
              <h2 className="font-semibold">Resume Improvement</h2>
              <p className="mt-2 text-sm text-gray-500">
                Discover skill gaps and personalized recommendations.
              </p>
              <p className="mt-3 text-xs text-gray-500">
                Coming soon
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
