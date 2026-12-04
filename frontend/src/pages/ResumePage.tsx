export function ResumePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          My Resume
        </h1>

        <p className="mt-2 text-gray-500">
          Create, manage and improve your professional resume.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

        <section className="rounded-xl border p-6 shadow-sm">
          <h2 className="text-xl font-semibold">
            Resume Builder
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Create and edit your resume using a standardized
            professional template.
          </p>
        </section>

        <section className="rounded-xl border p-6 shadow-sm">
          <h2 className="text-xl font-semibold">
            Resume Preview
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Preview and download your resume as a PDF.
          </p>
        </section>

        <section className="rounded-xl border p-6 shadow-sm">
          <h2 className="text-xl font-semibold">
            Company Analysis
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Analyze your resume for any company and job role
            with an optional job description.
          </p>
        </section>

        <section className="rounded-xl border p-6 shadow-sm">
          <h2 className="text-xl font-semibold">
            Resume Improvement
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Discover your resume match score, skill gaps
            and personalized recommendations.
          </p>
        </section>

      </div>
    </div>
  );
}