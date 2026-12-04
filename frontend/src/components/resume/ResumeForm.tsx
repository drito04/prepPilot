import type { FormEvent } from 'react';
import type { ResumeData } from '../../api/resumeTypes';
import {
  ResumeInput,
  ResumeTextarea,
  ResumeSection,
  ResumeEntry,
} from './ResumeFields';

interface Props {
  data: ResumeData;
  onChange: (data: ResumeData) => void;
  onSave: () => void;
  saving: boolean;
}

type EntrySection =
  | 'education'
  | 'experience'
  | 'projects'
  | 'certifications'
  | 'languages';

interface FieldConfig {
  key: string;
  label: string;
  required?: boolean;
  multiline?: boolean;
  maxLength: number;
}

interface SectionConfig {
  key: EntrySection;
  title: string;
  singular: string;
  limit: number;
  fields: FieldConfig[];
}

const sections: SectionConfig[] = [
  {
    key: 'education',
    title: 'Education',
    singular: 'Education',
    limit: 20,
    fields: [
      { key: 'institution', label: 'Institution', required: true, maxLength: 200 },
      { key: 'degree', label: 'Degree / Qualification', required: true, maxLength: 150 },
      { key: 'fieldOfStudy', label: 'Specialization', maxLength: 150 },
      { key: 'startDate', label: 'Start Date', maxLength: 30 },
      { key: 'endDate', label: 'End Date / Expected Graduation', maxLength: 30 },
      { key: 'grade', label: 'CGPA / Percentage / Grade', maxLength: 50 },
    ],
  },
  {
    key: 'experience',
    title: 'Experience and Internships',
    singular: 'Experience',
    limit: 30,
    fields: [
      { key: 'company', label: 'Organization', required: true, maxLength: 200 },
      { key: 'role', label: 'Designation / Role', required: true, maxLength: 150 },
      { key: 'employmentType', label: 'Employment Type', maxLength: 100 },
      { key: 'startDate', label: 'Start Date', maxLength: 30 },
      { key: 'endDate', label: 'End Date / Present', maxLength: 30 },
      { key: 'description', label: 'Responsibilities and Contributions', multiline: true, maxLength: 3000 },
    ],
  },
  {
    key: 'projects',
    title: 'Projects',
    singular: 'Project',
    limit: 30,
    fields: [
      { key: 'title', label: 'Project Title', required: true, maxLength: 200 },
      { key: 'technologies', label: 'Technologies / Tools / Methods', maxLength: 500 },
      { key: 'description', label: 'Project Description', multiline: true, maxLength: 3000 },
      { key: 'link', label: 'Project Link', maxLength: 500 },
    ],
  },
  {
    key: 'certifications',
    title: 'Certifications',
    singular: 'Certification',
    limit: 30,
    fields: [
      { key: 'name', label: 'Certification Name', required: true, maxLength: 200 },
      { key: 'issuer', label: 'Issuing Organization', maxLength: 200 },
      { key: 'date', label: 'Completion Date', maxLength: 30 },
      { key: 'credentialUrl', label: 'Credential URL', maxLength: 500 },
    ],
  },
  {
    key: 'languages',
    title: 'Languages',
    singular: 'Language',
    limit: 20,
    fields: [
      { key: 'name', label: 'Language', required: true, maxLength: 100 },
      { key: 'proficiency', label: 'Proficiency', maxLength: 100 },
    ],
  },
];

export function ResumeForm({
  data,
  onChange,
  onSave,
  saving,
}: Props) {

  function update<K extends keyof ResumeData>(
    key: K,
    value: ResumeData[K]
  ) {
    onChange({ ...data, [key]: value });
  }

  function updatePersonal(
    key: keyof ResumeData['personalDetails'],
    value: string
  ) {
    update('personalDetails', {
      ...data.personalDetails,
      [key]: value,
    });
  }

  function renderEntries(config: SectionConfig) {
    const entries = data[config.key];

    function addEntry() {
      if (entries.length >= config.limit) return;

      const empty = Object.fromEntries(
        config.fields.map((field) => [field.key, ''])
      );

      onChange({
        ...data,
        [config.key]: [...entries, empty],
      });
    }

    function removeEntry(index: number) {
      onChange({
        ...data,
        [config.key]: entries.filter((_, i) => i !== index),
      });
    }

    function updateEntry(
      index: number,
      key: string,
      value: string
    ) {
      onChange({
        ...data,
        [config.key]: entries.map((entry, i) =>
          i === index ? { ...entry, [key]: value } : entry
        ),
      });
    }

    return (
      <ResumeSection
        key={config.key}
        title={config.title}
        onAdd={entries.length < config.limit ? addEntry : undefined}
        addLabel={config.singular}
      >
        {entries.length === 0 && (
          <p className="text-sm text-gray-500">
            No entries added. This section is optional.
          </p>
        )}

        {entries.map((entry, index) => (
          <ResumeEntry
            key={index}
            title={`${config.singular} ${index + 1}`}
            onRemove={() => removeEntry(index)}
          >
            <div className="grid gap-4 md:grid-cols-2">
              {config.fields.map((field) => {
                const value = String(
                  Object.entries(entry).find(
                    ([key]) => key === field.key
                  )?.[1] ?? ''
                );

                const Field = field.multiline
                  ? ResumeTextarea
                  : ResumeInput;

                return (
                  <div
                    key={field.key}
                    className={field.multiline ? 'md:col-span-2' : ''}
                  >
                    <Field
                      label={field.label}
                      value={value}
                      required={field.required}
                      maxLength={field.maxLength}
                      onChange={(value) =>
                        updateEntry(index, field.key, value)
                      }
                    />
                  </div>
                );
              })}
            </div>
          </ResumeEntry>
        ))}
      </ResumeSection>
    );
  }

  function renderStringList(
    key: 'skills' | 'achievements',
    title: string,
    singular: string,
    limit: number,
    maxLength: number
  ) {
    const entries = data[key];

    return (
      <ResumeSection
        title={title}
        addLabel={singular}
        onAdd={
          entries.length < limit
            ? () => update(key, [...entries, ''])
            : undefined
        }
      >
        {entries.length === 0 && (
          <p className="text-sm text-gray-500">
            No entries added.
          </p>
        )}

        {entries.map((value, index) => (
          <ResumeEntry
            key={index}
            title={`${singular} ${index + 1}`}
            onRemove={() =>
              update(key, entries.filter((_, i) => i !== index))
            }
          >
            <ResumeInput
              label={singular}
              value={value}
              required
              maxLength={maxLength}
              onChange={(value) =>
                update(
                  key,
                  entries.map((entry, i) =>
                    i === index ? value : entry
                  )
                )
              }
            />
          </ResumeEntry>
        ))}
      </ResumeSection>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={saving} className="min-w-0 space-y-6">

        <ResumeSection
          title="Personal Details"
          description="Enter your professional contact information."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <ResumeInput
              label="Full Name"
              value={data.personalDetails.fullName}
              onChange={(v) => updatePersonal('fullName', v)}
              required
              maxLength={150}
            />

            <ResumeInput
              label="Email"
              type="email"
              value={data.personalDetails.email}
              onChange={(v) => updatePersonal('email', v)}
              required
              maxLength={254}
            />

            <ResumeInput
              label="Phone Number"
              type="tel"
              value={data.personalDetails.phone}
              onChange={(v) => updatePersonal('phone', v)}
              maxLength={30}
            />

            <ResumeInput
              label="Location"
              value={data.personalDetails.location}
              onChange={(v) => updatePersonal('location', v)}
              maxLength={200}
            />

            <ResumeInput
              label="LinkedIn"
              value={data.personalDetails.linkedin}
              onChange={(v) => updatePersonal('linkedin', v)}
              maxLength={500}
            />

            <ResumeInput
              label="GitHub"
              value={data.personalDetails.github}
              onChange={(v) => updatePersonal('github', v)}
              maxLength={500}
            />

            <ResumeInput
              label="Portfolio / Website"
              value={data.personalDetails.portfolio}
              onChange={(v) => updatePersonal('portfolio', v)}
              maxLength={500}
            />
          </div>
        </ResumeSection>

        <ResumeSection title="Professional Summary">
          <ResumeTextarea
            label="Summary / Career Objective"
            value={data.summary}
            onChange={(v) => update('summary', v)}
            maxLength={2000}
            placeholder="Describe your background, strengths and career interests."
          />
        </ResumeSection>

        {renderEntries(sections[0])}

        {renderStringList('skills', 'Skills', 'Skill', 100, 100)}

        {renderEntries(sections[1])}
        {renderEntries(sections[2])}
        {renderEntries(sections[3])}

        {renderStringList(
          'achievements',
          'Achievements and Activities',
          'Achievement',
          30,
          1000
        )}

        {renderEntries(sections[4])}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving Resume...' : 'Save Resume'}
          </button>
        </div>

      </fieldset>
    </form>
  );
}
