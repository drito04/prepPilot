import { useId } from 'react';
import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
  maxLength?: number;
}

const inputClass =
  'w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

export function ResumeInput({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  type = 'text',
  maxLength,
}: FieldProps) {
  const id = useId();

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

export function ResumeTextarea({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  maxLength,
}: FieldProps) {
  const id = useId();

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <textarea
        id={id}
        value={value}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        rows={4}
        className={inputClass + ' resize-y'}
      />
    </div>
  );
}

interface SectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  onAdd?: () => void;
  addLabel?: string;
}

export function ResumeSection({
  title,
  description,
  children,
  onAdd,
  addLabel = 'Add',
}: SectionProps) {
  return (
    <section className="space-y-4 rounded-xl border p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-gray-500">
              {description}
            </p>
          )}
        </div>

        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
          >
            + {addLabel}
          </button>
        )}
      </div>

      {children}
    </section>
  );
}

interface EntryProps {
  title: string;
  children: ReactNode;
  onRemove: () => void;
}

export function ResumeEntry({
  title,
  children,
  onRemove,
}: EntryProps) {
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>

        <button
          type="button"
          onClick={onRemove}
          aria-label={'Remove ' + title}
          className="rounded-md px-3 py-1 text-sm text-red-600 hover:bg-red-50"
        >
          Remove
        </button>
      </div>

      {children}
    </div>
  );
}
