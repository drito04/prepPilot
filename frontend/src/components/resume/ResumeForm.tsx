import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  ResumeData,
  TechnicalSkills,
} from '../../api/resumeTypes';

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
  | 'responsibilities'
  | 'languages';

interface FieldConfig {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
  options?: string[];
  maxLength: number;
}

interface SectionConfig {
  key: EntrySection;
  title: string;
  singular: string;
  description: string;
  limit: number;
  fields: FieldConfig[];
}

const proficiencyOptions = [
  'Basic',
  'Conversational',
  'Professional',
  'Fluent',
  'Native / Bilingual',
];

const sections: SectionConfig[] = [
  {
    key: 'education',
    title: 'Education',
    singular: 'Qualification',
    description:
      'Add your B.Tech, Diploma, Class XII and Class X qualifications as applicable.',
    limit: 20,
    fields: [
      {
        key: 'institution',
        label: 'College / School',
        placeholder: 'e.g. Techno Main Salt Lake',
        required: true,
        maxLength: 200,
      },
      {
        key: 'degree',
        label: 'Degree / Qualification',
        placeholder: 'e.g. B.Tech, Class XII, Class X',
        required: true,
        maxLength: 150,
      },
      {
        key: 'fieldOfStudy',
        label: 'Branch / Stream / Specialization',
        placeholder: 'e.g. CSE, Mechanical, Science',
        maxLength: 150,
      },
      {
        key: 'startDate',
        label: 'Start Year / Date',
        placeholder: 'e.g. August 2023',
        maxLength: 30,
      },
      {
        key: 'endDate',
        label: 'Passing Year / Expected Graduation',
        placeholder: 'e.g. June 2027',
        maxLength: 30,
      },
      {
        key: 'grade',
        label: 'CGPA / Percentage / Grade',
        placeholder: 'e.g. 8.56 CGPA or 85%',
        maxLength: 50,
      },
    ],
  },
  {
    key: 'experience',
    title: 'Internships and Work Experience',
    singular: 'Experience',
    description:
      'Add internships, industrial training, research or work experience.',
    limit: 30,
    fields: [
      {
        key: 'company',
        label: 'Company / Organization',
        placeholder: 'Organization name',
        required: true,
        maxLength: 200,
      },
      {
        key: 'role',
        label: 'Job Title / Designation',
        placeholder: 'e.g. Software Development Intern',
        required: true,
        maxLength: 150,
      },
      {
        key: 'employmentType',
        label: 'Employment Type',
        placeholder: 'e.g. Internship, Training, Part-time',
        maxLength: 100,
      },
      {
        key: 'startDate',
        label: 'Start Date',
        placeholder: 'e.g. June 2026',
        maxLength: 30,
      },
      {
        key: 'endDate',
        label: 'End Date',
        placeholder: 'e.g. August 2026 or Present',
        maxLength: 30,
      },
      {
        key: 'description',
        label: 'Responsibilities and Contributions',
        placeholder:
          'Describe your work, technologies used and measurable results.',
        multiline: true,
        maxLength: 3000,
      },
    ],
  },
  {
    key: 'projects',
    title: 'Academic and Personal Projects',
    singular: 'Project',
    description:
      'Add academic, final-year, personal or engineering projects.',
    limit: 30,
    fields: [
      {
        key: 'title',
        label: 'Project Title',
        placeholder: 'e.g. Smart Attendance System',
        required: true,
        maxLength: 200,
      },
      {
        key: 'technologies',
        label: 'Technologies / Tools Used',
        placeholder: 'e.g. Python, OpenCV, PostgreSQL',
        maxLength: 500,
      },
      {
        key: 'description',
        label: 'Project Description',
        placeholder:
          'Explain the problem, your solution, contribution and results.',
        multiline: true,
        maxLength: 3000,
      },
      {
        key: 'link',
        label: 'GitHub / Demo / Project Link',
        placeholder: 'https://github.com/username/project',
        maxLength: 500,
      },
    ],
  },
  {
    key: 'certifications',
    title: 'Certifications and Training',
    singular: 'Certification',
    description:
      'Add relevant certificates, workshops and professional training.',
    limit: 30,
    fields: [
      {
        key: 'name',
        label: 'Certificate / Training Name',
        placeholder: 'e.g. Python Programming',
        required: true,
        maxLength: 200,
      },
      {
        key: 'issuer',
        label: 'Issuing Organization',
        placeholder: 'e.g. NPTEL, Coursera, Cisco',
        maxLength: 200,
      },
      {
        key: 'date',
        label: 'Completion Date',
        placeholder: 'e.g. July 2026',
        maxLength: 30,
      },
      {
        key: 'credentialUrl',
        label: 'Certificate Link',
        placeholder: 'https://...',
        maxLength: 500,
      },
    ],
  },
  {
    key: 'responsibilities',
    title: 'Positions of Responsibility',
    singular: 'Responsibility',
    description:
      'Add leadership roles, college clubs, volunteering or event management.',
    limit: 20,
    fields: [
      {
        key: 'role',
        label: 'Position / Role',
        placeholder: 'e.g. Technical Club Coordinator',
        required: true,
        maxLength: 150,
      },
      {
        key: 'organization',
        label: 'Club / Organization',
        placeholder: 'e.g. College Coding Club',
        maxLength: 200,
      },
      {
        key: 'startDate',
        label: 'Start Date',
        placeholder: 'e.g. January 2025',
        maxLength: 30,
      },
      {
        key: 'endDate',
        label: 'End Date',
        placeholder: 'e.g. Present',
        maxLength: 30,
      },
      {
        key: 'description',
        label: 'Contributions',
        placeholder: 'Describe your responsibilities and achievements.',
        multiline: true,
        maxLength: 2000,
      },
    ],
  },
  {
    key: 'languages',
    title: 'Spoken Languages (Optional)',
    singular: 'Spoken Language',
    description:
      'Human languages only, such as English, Hindi or Bengali. Enter programming languages in Technical Skills.',
    limit: 20,
    fields: [
      {
        key: 'name',
        label: 'Spoken Language',
        placeholder: 'e.g. English',
        required: true,
        maxLength: 100,
      },
      {
        key: 'proficiency',
        label: 'Language Proficiency',
        options: proficiencyOptions,
        maxLength: 100,
      },
    ],
  },
];

const skillCategories: {
  key: keyof TechnicalSkills;
  label: string;
  placeholder: string;
  limit: number;
}[] = [
  {
    key: 'programmingLanguages',
    label: 'Programming Languages',
    placeholder: 'Python, C++, Java, C',
    limit: 50,
  },
  {
    key: 'frameworksAndLibraries',
    label: 'Frameworks and Libraries',
    placeholder: 'React, NumPy, Pandas, TensorFlow',
    limit: 50,
  },
  {
    key: 'databases',
    label: 'Databases',
    placeholder: 'MySQL, PostgreSQL, MongoDB',
    limit: 50,
  },
  {
    key: 'domainSkills',
    label: 'Domain-Specific / Engineering Skills',
    placeholder: 'Machine Learning, VLSI, CAD, Power Systems',
    limit: 50,
  },
  {
    key: 'toolsAndPlatforms',
    label: 'Tools and Platforms',
    placeholder: 'Git, Docker, AWS, MATLAB, AutoCAD',
    limit: 50,
  },
  {
    key: 'coreSubjects',
    label: 'Core Engineering Subjects',
    placeholder: 'DBMS, OS, CN, Thermodynamics',
    limit: 50,
  },
  {
    key: 'softSkills',
    label: 'Soft Skills',
    placeholder: 'Communication, Teamwork, Problem Solving',
    limit: 50,
  },
  {
    key: 'otherSkills',
    label: 'Other Skills',
    placeholder: 'Excel, Power BI, Technical Writing',
    limit: 100,
  },
];

function cleanList(values: string[]): string[] {
  const seen = new Set<string>();

  return values
    .map((value) => value.trim())
    .filter((value) => {
      const key = value.toLowerCase();

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    });
}

function ResumeSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const id = useId();

  const availableOptions =
    value && !options.includes(value)
      ? [...options, value]
      : options;

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
      >
        <option value="">Select proficiency</option>

        {availableOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ResumeForm({
  data,
  onChange,
  onSave,
  saving,
}: Props) {
  const [validationError, setValidationError] = useState('');

  function update<K extends keyof ResumeData>(
    key: K,
    value: ResumeData[K]
  ) {
    setValidationError('');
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

  function updateTechnicalSkill(
    key: keyof TechnicalSkills,
    value: string
  ) {
    update('technicalSkills', {
      ...data.technicalSkills,
      [key]: value.split(','),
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
        description={config.description}
        onAdd={
          entries.length < config.limit
            ? addEntry
            : undefined
        }
        addLabel={config.singular}
      >
        {entries.length === 0 && (
          <p className="text-sm text-gray-500">
            No entries added. Leave empty if not applicable.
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
                  Object.entries(entry ?? {}).find(
                    ([key]) => key === field.key
                  )?.[1] ?? ''
                );

                if (field.options) {
                  return (
                    <ResumeSelect
                      key={field.key}
                      label={field.label}
                      value={value}
                      options={field.options}
                      onChange={(value) =>
                        updateEntry(index, field.key, value)
                      }
                    />
                  );
                }

                const Field = field.multiline
                  ? ResumeTextarea
                  : ResumeInput;

                return (
                  <div
                    key={field.key}
                    className={
                      field.multiline ? 'md:col-span-2' : ''
                    }
                  >
                    <Field
                      label={field.label}
                      value={value}
                      required={field.required}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError('');

    for (const category of skillCategories) {
      const values = cleanList(
        data.technicalSkills[category.key]
      );

      if (values.length > category.limit) {
        setValidationError(
          `${category.label}: maximum ${category.limit} skills allowed.`
        );
        return;
      }

      if (values.some((value) => value.length > 100)) {
        setValidationError(
          `${category.label}: each skill must be 100 characters or fewer.`
        );
        return;
      }
    }

    const coursework = cleanList(data.coursework);

    if (
      coursework.length > 50 ||
      coursework.some((value) => value.length > 150)
    ) {
      setValidationError(
        'Coursework allows up to 50 entries, with 150 characters per entry.'
      );
      return;
    }

    onSave();
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset
        disabled={saving}
        className="min-w-0 space-y-6"
      >
        <ResumeSection
          title="Personal Details"
          description="Enter the contact information you want employers to see."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <ResumeInput
              label="Full Name"
              value={data.personalDetails.fullName}
              onChange={(v) => updatePersonal('fullName', v)}
              placeholder="Your full name"
              required
              maxLength={150}
            />

            <ResumeInput
              label="Email"
              type="email"
              value={data.personalDetails.email}
              onChange={(v) => updatePersonal('email', v)}
              placeholder="student@example.com"
              required
              maxLength={254}
            />

            <ResumeInput
              label="Phone Number"
              type="tel"
              value={data.personalDetails.phone}
              onChange={(v) => updatePersonal('phone', v)}
              placeholder="+91 9876543210"
              maxLength={30}
            />

            <ResumeInput
              label="Location"
              value={data.personalDetails.location}
              onChange={(v) => updatePersonal('location', v)}
              placeholder="City, State"
              maxLength={200}
            />

            <ResumeInput
              label="LinkedIn Profile"
              value={data.personalDetails.linkedin}
              onChange={(v) => updatePersonal('linkedin', v)}
              placeholder="https://linkedin.com/in/username"
              maxLength={500}
            />

            <ResumeInput
              label="GitHub Profile"
              value={data.personalDetails.github}
              onChange={(v) => updatePersonal('github', v)}
              placeholder="https://github.com/username"
              maxLength={500}
            />

            <ResumeInput
              label="Portfolio / Website"
              value={data.personalDetails.portfolio}
              onChange={(v) => updatePersonal('portfolio', v)}
              placeholder="https://yourportfolio.com"
              maxLength={500}
            />
          </div>
        </ResumeSection>

        <ResumeSection
          title="Career Objective / Professional Summary"
          description="Briefly introduce your engineering background, strengths and career interests."
        >
          <ResumeTextarea
            label="Professional Summary"
            value={data.summary}
            onChange={(v) => update('summary', v)}
            maxLength={2000}
            placeholder="Final-year engineering student with experience in academic projects and relevant technical skills, seeking an opportunity to apply and develop professional knowledge."
          />
        </ResumeSection>

        {renderEntries(sections[0])}

        <ResumeSection
          title="Technical and Professional Skills"
          description="Enter comma-separated skills. Fill only the categories relevant to your engineering branch."
        >
          <div className="grid gap-4 md:grid-cols-2">
            {skillCategories.map((category) => (
              <div key={category.key} className="space-y-1">
                <ResumeInput
                  label={category.label}
                  value={
                    data.technicalSkills[category.key].join(',')
                  }
                  placeholder={category.placeholder}
                  onChange={(value) =>
                    updateTechnicalSkill(category.key, value)
                  }
                  maxLength={category.limit * 101}
                />

                <p className="text-xs text-gray-500">
                  {
                    cleanList(
                      data.technicalSkills[category.key]
                    ).length
                  } skills entered
                </p>
              </div>
            ))}
          </div>

          {data.skills.length > 0 && (
            <ResumeInput
              label="Previously Saved Skills"
              value={data.skills.join(',')}
              placeholder="Existing skills"
              onChange={(value) =>
                update('skills', value.split(','))
              }
              maxLength={10100}
            />
          )}

          <p className="text-xs text-gray-500">
            Separate each skill with a comma. Empty categories
            will not appear in the final resume.
          </p>
        </ResumeSection>

        {renderEntries(sections[1])}
        {renderEntries(sections[2])}
        {renderEntries(sections[3])}

        <ResumeSection
          title="Relevant Coursework"
          description="Enter relevant courses, electives or academic training separated by commas."
        >
          <ResumeTextarea
            label="Coursework"
            value={data.coursework.join(',')}
            onChange={(value) =>
              update('coursework', value.split(','))
            }
            placeholder="Data Structures, Computer Networks, Machine Learning"
            maxLength={7550}
          />
        </ResumeSection>

        <ResumeSection
          title="Achievements and Activities"
          description="Add hackathon results, coding achievements, academic awards or competitions."
          addLabel="Achievement"
          onAdd={
            data.achievements.length < 30
              ? () =>
                  update('achievements', [
                    ...data.achievements,
                    '',
                  ])
              : undefined
          }
        >
          {data.achievements.length === 0 && (
            <p className="text-sm text-gray-500">
              No achievements added.
            </p>
          )}

          {data.achievements.map((value, index) => (
            <ResumeEntry
              key={index}
              title={`Achievement ${index + 1}`}
              onRemove={() =>
                update(
                  'achievements',
                  data.achievements.filter(
                    (_, i) => i !== index
                  )
                )
              }
            >
              <ResumeTextarea
                label="Achievement Description"
                value={value}
                required
                maxLength={1000}
                placeholder="e.g. Won first place in a college-level hackathon."
                onChange={(value) =>
                  update(
                    'achievements',
                    data.achievements.map((entry, i) =>
                      i === index ? value : entry
                    )
                  )
                }
              />
            </ResumeEntry>
          ))}
        </ResumeSection>

        {renderEntries(sections[4])}
        {renderEntries(sections[5])}

        {validationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {validationError}
          </div>
        )}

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
