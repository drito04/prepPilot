import { useEffect, useMemo, useRef } from 'react';
import { usePDF } from '@react-pdf/renderer';
import type { ResumeData } from '../../api/resumeTypes';
import { ResumePDF } from './ResumePDF';

interface Props {
  data: ResumeData;
  autoDownload?: boolean;
  onAutoDownload?: () => void;
}

export function ResumePreview({
  data,
  autoDownload = false,
  onAutoDownload,
}: Props) {

  const document = useMemo(
    () => <ResumePDF data={data} />,
    [data]
  );

  const [instance] = usePDF({ document });

  const filename =
    (data.personalDetails.fullName || 'Student')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_') +
    '_Resume.pdf';

  const downloadRef = useRef<HTMLAnchorElement>(null);

  const attempted = useRef(false);

  useEffect(() => {
    if (
      !autoDownload ||
      attempted.current ||
      instance.loading ||
      instance.error ||
      !instance.url ||
      !downloadRef.current
    ) {
      return;
    }

    attempted.current = true;

    downloadRef.current.click();

    onAutoDownload?.();

  }, [
    autoDownload,
    instance.loading,
    instance.error,
    instance.url,
    onAutoDownload,
  ]);

  return (
    <section className="space-y-4 rounded-xl border p-5 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-xl font-semibold">
            Resume Preview
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            View and download your professional resume.
          </p>
        </div>

        {!instance.loading &&
          !instance.error &&
          instance.url && (
            <a
              ref={downloadRef}
              href={instance.url}
              download={filename}
              className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Download Resume
            </a>
          )}

      </div>

      {instance.loading && (
        <div
          role="status"
          className="rounded-lg border p-8 text-center"
        >
          Generating your professional resume...
        </div>
      )}

      {instance.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Unable to generate the resume PDF.
          Please check your resume details and try again.
        </div>
      )}

      {!instance.loading &&
        !instance.error &&
        instance.url && (
          <div className="overflow-hidden rounded-lg border bg-gray-100">
            <iframe
              src={instance.url}
              title="Professional Resume PDF Preview"
              className="h-[800px] w-full"
            />
          </div>
        )}

    </section>
  );
}
