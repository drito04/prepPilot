import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ApiError } from '../api/client';
import { getResume, saveResume } from '../api/resume';

import {
  createEmptyResume,
  createEmptyTechnicalSkills,
  type ResumeData,
  type ResumeResponse,
  type TechnicalSkills,
} from '../api/resumeTypes';

import { ResumeForm } from '../components/resume/ResumeForm';
import { Alert } from '../components/Alert';
import { Loading } from '../components/Loading';
import { PageTitle } from '../components/PageTitle';

const ResumePreview = lazy(() =>
  import('../components/resume/ResumePreview').then(
    (module) => ({ default: module.ResumePreview })
  )
);

function cleanText(value: unknown): string {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function cleanList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];

  const seen = new Set<string>();

  return values
    .map(cleanText)
    .filter((value) => {
      const key = value.toLowerCase();

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    });
}

function normalizeTechnicalSkills(
  value: Partial<TechnicalSkills> | null | undefined
): TechnicalSkills {
  const empty = createEmptyTechnicalSkills();

  return {
    ...empty,
    programmingLanguages: cleanList(value?.programmingLanguages),
    frameworksAndLibraries: cleanList(value?.frameworksAndLibraries),
    databases: cleanList(value?.databases),
    domainSkills: cleanList(value?.domainSkills),
    toolsAndPlatforms: cleanList(value?.toolsAndPlatforms),
    coreSubjects: cleanList(value?.coreSubjects),
    softSkills: cleanList(value?.softSkills),
    otherSkills: cleanList(value?.otherSkills),
  };
}

function normalizeResume(
  response: ResumeResponse,
  fullName: string,
  email: string
): ResumeData {
  const empty = createEmptyResume(fullName, email);

  if (!response.exists) return empty;

  const saved = response.resumeData ?? {};

  return {
    personalDetails: {
      fullName: cleanText(saved.personalDetails?.fullName) || fullName,
      email: cleanText(saved.personalDetails?.email) || email,
      phone: cleanText(saved.personalDetails?.phone),
      location: cleanText(saved.personalDetails?.location),
      linkedin: cleanText(saved.personalDetails?.linkedin),
      github: cleanText(saved.personalDetails?.github),
      portfolio: cleanText(saved.personalDetails?.portfolio),
    },

    summary: cleanText(saved.summary),

    education: (saved.education ?? [])
      .filter(Boolean)
      .map((item) => ({
        institution: cleanText(item.institution),
        degree: cleanText(item.degree),
        fieldOfStudy: cleanText(item.fieldOfStudy),
        startDate: cleanText(item.startDate),
        endDate: cleanText(item.endDate),
        grade: cleanText(item.grade),
      })),

    skills: cleanList(saved.skills),

    technicalSkills: normalizeTechnicalSkills(
      saved.technicalSkills
    ),

    experience: (saved.experience ?? [])
      .filter(Boolean)
      .map((item) => ({
        company: cleanText(item.company),
        role: cleanText(item.role),
        employmentType: cleanText(item.employmentType),
        startDate: cleanText(item.startDate),
        endDate: cleanText(item.endDate),
        description: cleanText(item.description),
      })),

    projects: (saved.projects ?? [])
      .filter(Boolean)
      .map((item) => ({
        title: cleanText(item.title),
        technologies: cleanText(item.technologies),
        description: cleanText(item.description),
        link: cleanText(item.link),
      })),

    certifications: (saved.certifications ?? [])
      .filter(Boolean)
      .map((item) => ({
        name: cleanText(item.name),
        issuer: cleanText(item.issuer),
        date: cleanText(item.date),
        credentialUrl: cleanText(item.credentialUrl),
      })),

    coursework: cleanList(saved.coursework),

    achievements: cleanList(saved.achievements),

    responsibilities: (saved.responsibilities ?? [])
      .filter(Boolean)
      .map((item) => ({
        role: cleanText(item.role),
        organization: cleanText(item.organization),
        startDate: cleanText(item.startDate),
        endDate: cleanText(item.endDate),
        description: cleanText(item.description),
      })),

    languages: (saved.languages ?? [])
      .filter(Boolean)
      .map((item) => ({
        name: cleanText(item.name),
        proficiency: cleanText(item.proficiency),
      })),
  };
}

function prepareResumeForSave(
  data: ResumeData
): ResumeData {
  const technicalSkills = normalizeTechnicalSkills(
    data.technicalSkills
  );

  const categorizedSkills = new Set(
    Object.values(technicalSkills)
      .flat()
      .map((skill) => skill.toLowerCase())
  );

  const legacySkills = cleanList(data.skills)
    .filter(
      (skill) =>
        !categorizedSkills.has(skill.toLowerCase())
    );

  return {
    ...data,

    personalDetails: {
      fullName: cleanText(data.personalDetails.fullName),
      email: cleanText(data.personalDetails.email),
      phone: cleanText(data.personalDetails.phone),
      location: cleanText(data.personalDetails.location),
      linkedin: cleanText(data.personalDetails.linkedin),
      github: cleanText(data.personalDetails.github),
      portfolio: cleanText(data.personalDetails.portfolio),
    },

    summary: cleanText(data.summary),

    skills: legacySkills,

    technicalSkills,

    coursework: cleanList(data.coursework),

    achievements: cleanList(data.achievements),
  };
}

export function ResumePage() {
  const { user } = useAuth();

  const [searchParams] = useSearchParams();
  const requestedView = searchParams.get('view');

  const fullName = user?.fullName ?? '';
  const email = user?.email ?? '';

  const [data, setData] = useState<ResumeData>(
    () => createEmptyResume(fullName, email)
  );

  const [savedData, setSavedData] =
    useState<ResumeData | null>(null);

  const [activeTab, setActiveTab] =
    useState<'edit' | 'preview'>(() =>
      requestedView === 'preview' ||
      requestedView === 'download'
        ? 'preview'
        : 'edit'
    );

  const [autoDownload, setAutoDownload] = useState(
    requestedView === 'download'
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [success, setSuccess] = useState('');
  const [version, setVersion] = useState(0);

  const [updatedAt, setUpdatedAt] =
    useState<string | null>(null);

  const [dirty, setDirty] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getResume()
      .then((response) => {
        if (cancelled) return;

        const normalized = normalizeResume(
          response,
          fullName,
          email
        );

        if (!response.exists) {
          setActiveTab('edit');
          setAutoDownload(false);
        }

        setData(normalized);

        setSavedData(
          response.exists ? normalized : null
        );

        setVersion(response.version ?? 0);
        setUpdatedAt(response.updatedAt ?? null);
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

    setSaveError('');
    setSuccess('');

    const preparedData = prepareResumeForSave(data);

    if (
      preparedData.skills.length > 100 ||
      preparedData.skills.some(
        (skill) => skill.length > 100
      )
    ) {
      setSaveError(
        'Previously saved skills must contain at most 100 entries, with 100 characters per skill.'
      );
      return;
    }

    if (
      !preparedData.personalDetails.fullName ||
      !preparedData.personalDetails.email
    ) {
      setSaveError(
        'Full name and email are required.'
      );
      return;
    }

    setSaving(true);

    try {
      const response = await saveResume(preparedData);

      const normalized = normalizeResume(
        response,
        fullName,
        email
      );

      setData(normalized);
      setSavedData(normalized);
      setVersion(response.version);
      setUpdatedAt(response.updatedAt);
      setDirty(false);

      setSuccess(
        'Your resume has been saved successfully.'
      );
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        const details = error.details
          .map(
            (detail) =>
              `${detail.field}: ${detail.message}`
          )
          .join('; ');

        setSaveError(
          details
            ? `${error.message} - ${details}`
            : error.message
        );
      } else {
        setSaveError(
          'Could not save your resume. Please try again.'
        );
      }
    } finally {
      setSaving(false);
    }
  }

  const tabClass =
    'rounded-lg px-5 py-3 text-sm font-semibold transition-colors disabled:opacity-50';

  const activeClass =
    ' bg-blue-600 text-white';

  const inactiveClass =
    ' border hover:bg-gray-100';

  return (
    <div className="mx-auto max-w-6xl space-y-6">

      <PageTitle
        title="My Resume"
        description="Build your engineering resume for campus placements and professional opportunities."
      />

      {loading && (
        <Loading label="Loading your resume..." />
      )}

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
              Create a professional engineering resume.
              Complete the relevant sections and leave
              optional sections empty.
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
                Last saved: {
                  new Date(updatedAt).toLocaleString()
                }
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">

              <button
                type="button"
                disabled={saving}
                aria-pressed={activeTab === 'edit'}
                onClick={() => {
                  setAutoDownload(false);
                  setActiveTab('edit');
                }}
                className={
                  tabClass +
                  (activeTab === 'edit'
                    ? activeClass
                    : inactiveClass)
                }
              >
                Edit Resume
              </button>

              <button
                type="button"
                disabled={!savedData || saving}
                aria-pressed={activeTab === 'preview'}
                onClick={() => setActiveTab('preview')}
                className={
                  tabClass +
                  (activeTab === 'preview'
                    ? activeClass
                    : inactiveClass)
                }
              >
                View Resume
              </button>

            </div>

            {!savedData && (
              <p className="mt-3 text-xs text-gray-500">
                Save your resume to enable preview and download.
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

          {activeTab === 'edit' && (
            <>
              <ResumeForm
                data={data}
                onChange={handleChange}
                onSave={handleSave}
                saving={saving}
              />

              {success && (
                <div className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-4">

                  <p className="text-sm text-green-800">
                    {success}
                  </p>

                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white"
                  >
                    View Saved Resume
                  </button>

                </div>
              )}

              {saveError && (
                <Alert variant="error">{saveError}</Alert>
              )}
            </>
          )}

          {activeTab === 'preview' && savedData && (
            <>
              {dirty && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  You have unsaved changes. This preview
                  displays your last saved resume.
                </div>
              )}

              <Suspense
                fallback={
                  <Loading label="Loading PDF generator..." />
                }
              >
                <ResumePreview
                  key={version}
                  data={savedData}
                  autoDownload={autoDownload}
                  onAutoDownload={() => setAutoDownload(false)}
                />
              </Suspense>
            </>
          )}

          <div className="grid gap-4 md:grid-cols-2">

            <section className="rounded-xl border p-5">
              <h2 className="font-semibold">
                Company Analysis
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Analyze your resume for any company
                and job role.
              </p>

              <p className="mt-3 text-xs text-gray-500">
                Coming soon
              </p>
            </section>

            <section className="rounded-xl border p-5">
              <h2 className="font-semibold">
                Resume Improvement
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Discover skill gaps and personalized
                recommendations.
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
