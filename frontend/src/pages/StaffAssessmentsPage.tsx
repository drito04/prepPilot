import { useEffect, useState, type FormEvent } from 'react';
import { assessmentBank, assignAssessment, downloadResume, staffStudents, type AssessmentBank, type CampusProfile } from '../api/campus';
import { ApiError } from '../api/client';
import { AssessmentQuestionForms, type AptitudeDraft, type CodingDraft } from '../components/AssessmentQuestionForms';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { PageTitle } from '../components/PageTitle';

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';
const emptyBankFilters = { search: '', topic: '', difficulty: '', company: '', selected: false };
type BankFilters = typeof emptyBankFilters;

const assignmentFields: Record<string, string> = {
  title: 'Assessment title',
  scheduledAt: 'Scheduled start',
  closesAt: 'Scheduled end',
  durationMinutes: 'Aptitude duration',
  codingDurationMinutes: 'Coding duration',
  studentIds: 'Selected students',
  aptitudeIds: 'Selected aptitude questions',
  codingIds: 'Selected coding problems',
};

function fieldLabel(field: string) {
  const custom = /^(customAptitude|customCoding)\[(\d+)\](?:\.(.+))?$/.exec(field);
  if (!custom) return assignmentFields[field] ?? field;
  const kind = custom[1] === 'customAptitude' ? 'Aptitude question' : 'Coding problem';
  return `${kind} ${Number(custom[2]) + 1}${custom[3] ? ' · ' + custom[3] : ''}`;
}

function toggle(values: string[], id: string) {
  return values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
}

export function StaffAssessmentsPage() {
  const [students, setStudents] = useState<CampusProfile[]>([]);
  const [bank, setBank] = useState<AssessmentBank>();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [minCgpa, setMinCgpa] = useState('');
  const [minTenth, setMinTenth] = useState('');
  const [minTwelfth, setMinTwelfth] = useState('');
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [aptitudeFilters, setAptitudeFilters] = useState(emptyBankFilters);
  const [codingFilters, setCodingFilters] = useState(emptyBankFilters);
  const [aptitudeIds, setAptitudeIds] = useState<string[]>([]);
  const [codingIds, setCodingIds] = useState<string[]>([]);
  const [codingMarks, setCodingMarks] = useState<Record<string, number>>({});
  const [customAptitude, setCustomAptitude] = useState<AptitudeDraft[]>([]);
  const [customCoding, setCustomCoding] = useState<CodingDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([staffStudents(), assessmentBank()]).then(
      ([people, questions]) => { if (active) { setStudents(people); setBank(questions); } },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, []);

  const departments = [...new Set(students.flatMap((student) => student.department ? [student.department] : []))].sort();
  const term = search.trim().toLowerCase();
  const visible = students.filter((s) =>
    (!term || [s.name, s.rollNumber].some((field) => field?.toLowerCase().includes(term))) &&
    (!department || s.department === department) &&
    (s.cgpa ?? 0) >= Number(minCgpa) && (s.tenthMarks ?? 0) >= Number(minTenth) &&
    (s.twelfthMarks ?? 0) >= Number(minTwelfth),
  );

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const startValue = String(fields.get('startsAt') ?? '');
    const endValue = String(fields.get('endsAt') ?? '');
    const now = Date.now();
    const start = startValue ? new Date(startValue) : null;
    const end = new Date(endValue);
    setSuccess('');
    if (start && !(start.getTime() > now)) {
      setError('Choose a future start time, or leave Scheduled start blank to open immediately.');
      return;
    }
    if (!(end.getTime() > (start?.getTime() ?? now))) {
      setError('Choose a closing time after the test opens.');
      return;
    }
    if (codingIds.some((id) => {
      const marks = codingMarks[id] ?? 10;
      return !Number.isInteger(marks) || marks < 1 || marks > 1000;
    })) {
      setError('Enter maximum marks between 1 and 1000 for every selected coding problem.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const result = await assignAssessment({
        title: fields.get('title'), durationMinutes: Number(fields.get('durationMinutes')),
        scheduledAt: start?.toISOString() ?? null,
        closesAt: end.toISOString(),
        studentIds, aptitudeIds, codingIds,
        codingDurationMinutes: Number(fields.get('codingDurationMinutes')),
        codingMarks: Object.fromEntries(codingIds.map((id) => [id, codingMarks[id] ?? 10])),
        customAptitude: customAptitude.map((item) => ({
          topicId: item.topicId, difficulty: item.difficulty, company: item.company,
          statement: item.statement, explanation: item.explanation,
          options: item.type === 'MCQ' ? item.options : [],
          correctOption: item.type === 'MCQ' ? item.correctOption : null,
          correctText: item.type === 'FILL_IN' ? item.correctText : null,
        })),
        customCoding: customCoding.map((item) => ({
          topicId: item.topicId, difficulty: item.difficulty, company: item.company,
          title: item.title, statement: item.statement, constraints: item.constraints, cases: item.cases, maxMarks: item.maxMarks,
        })),
      });
      setSuccess(`Assigned to ${result.assignedCount} student(s).`);
      setStudentIds([]);
      setCustomAptitude([]);
      setCustomCoding([]);
      setAptitudeIds([]);
      setCodingIds([]);
      setCodingMarks({});
    } catch (failure) {
      setError(failure instanceof ApiError && failure.details.length
        ? failure.details.map(({ field, message }) => `${fieldLabel(field)}: ${message}`).join('\n')
        : (failure as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <PageTitle title="Assign assessments" description="Choose students and build a timed assessment with aptitude and coding questions." />
      {error && <Alert variant="error"><span className="whitespace-pre-line">{error}</span></Alert>}
      {success && <Alert variant="success">{success}</Alert>}
      {!bank && !error && <p role="status">Loading assessment tools…</p>}
      {bank && <form onSubmit={(event) => void assign(event)} className="space-y-4">
        <fieldset disabled={saving} className="space-y-4">
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Students</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <FormField label="Find by name or roll number" value={search} onChange={(e) => setSearch(e.target.value)} />
              <label className="space-y-1 text-sm"><span>Department</span>
                <select className={inputClass} value={department} onChange={(e) => setDepartment(e.target.value)}>
                  <option value="">All departments</option>
                  {departments.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <FormField label="Minimum CGPA" type="number" min={0} max={10} step="0.01" value={minCgpa} onChange={(e) => setMinCgpa(e.target.value)} />
              <FormField label="Minimum Class 10 (%)" type="number" min={0} max={100} step="0.01" value={minTenth} onChange={(e) => setMinTenth(e.target.value)} />
              <FormField label="Minimum Class 12 (%)" type="number" min={0} max={100} step="0.01" value={minTwelfth} onChange={(e) => setMinTwelfth(e.target.value)} />
            </div>
            <p className="text-sm text-slate-600">{visible.length} matching · {studentIds.length} selected</p>
            <div className="flex gap-4 text-sm">
              <button type="button" className="text-brand-700 underline disabled:opacity-50"
                disabled={!visible.length} onClick={() => setStudentIds((ids) => [...new Set([...ids, ...visible.map((student) => student.id)])])}>
                Select all matching students
              </button>
              <button type="button" className="text-brand-700 underline disabled:opacity-50"
                disabled={!studentIds.length} onClick={() => setStudentIds([])}>Clear selection</button>
            </div>
            <ul className="max-h-72 divide-y divide-slate-200 overflow-y-auto">
              {visible.map((student) => <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1 accent-brand-600" checked={studentIds.includes(student.id)}
                    onChange={() => setStudentIds((values) => toggle(values, student.id))} />
                  <span><strong>{student.name}</strong> · {student.rollNumber} · {student.department}
                    <span className="block text-xs text-slate-600">CGPA {student.cgpa} · Class 10 {student.tenthMarks}% · Class 12 {student.twelfthMarks}%</span></span>
                </label>
                <button type="button" className="text-sm text-brand-700 underline" onClick={() => void downloadResume(student.id).catch((failure: Error) => setError(failure.message))}>Resume</button>
              </li>)}
            </ul>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Assessment</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Assessment title" name="title" required maxLength={200} />
              <FormField label="Aptitude time (minutes)" name="durationMinutes" type="number" required min={1} max={180} defaultValue={30} />
              <FormField label="Scheduled start" name="startsAt" type="datetime-local"
                hint={`Leave blank to open immediately. Time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`} />
              <FormField label="Scheduled end" name="endsAt" type="datetime-local" required
                hint="Both sections close at this time." />
              <FormField label="Coding time (minutes)" name="codingDurationMinutes" type="number" required min={1} max={180} defaultValue={30} />
            </div>
            <p className="text-sm text-slate-600">Choose at least one of each question type. Set the maximum marks for each coding problem. Aptitude questions are worth 1 mark each.</p>
            <div className="grid gap-4 lg:grid-cols-2">
              {[{ label: 'Aptitude', bankItems: bank.aptitude, ids: aptitudeIds, set: setAptitudeIds, filters: aptitudeFilters, setFilters: setAptitudeFilters },
                { label: 'Coding', bankItems: bank.coding, ids: codingIds, set: setCodingIds, filters: codingFilters, setFilters: setCodingFilters }]
                .map(({ label, bankItems, ids, set, filters, setFilters }) => {
                const eligible = bankItems.filter((item) => item.assignable);
                const topicsFor = (item: AssessmentBank['coding'][number]) => item.tags?.length ? item.tags : [item.topic];
                const filterOptions = {
                  topic: [...new Set(eligible.flatMap(topicsFor))].sort(),
                  difficulty: ['EASY', 'MEDIUM', 'HARD'],
                  company: [...new Set(eligible.flatMap((item) => item.company ? [item.company] : []))].sort(),
                };
                function updateFilter<K extends keyof BankFilters>(key: K, value: BankFilters[K]) {
                  setFilters((previous) => ({ ...previous, [key]: value }));
                }
                const query = filters.search.trim().toLowerCase();
                const items = eligible.filter((item) =>
                  (!filters.selected || ids.includes(item.id)) &&
                  (!filters.topic || topicsFor(item).includes(filters.topic)) &&
                  (!filters.difficulty || item.difficulty === filters.difficulty) &&
                  (!filters.company || item.company === filters.company) &&
                  [item.label, item.company ?? '', ...topicsFor(item)].some((text) => text.toLowerCase().includes(query)));
                return <fieldset key={label} className="min-w-0 space-y-2">
                  <legend className="text-sm font-semibold">{label} bank · {ids.length} selected</legend>
                  <FormField label={label === 'Coding' ? 'Search by title or tag' : 'Search by question or topic'} type="search"
                    value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} />
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(['topic', 'difficulty', 'company'] as const).map((key) => <label key={key} className="space-y-1 text-sm">
                      <span className="capitalize">{key === 'topic' && label === 'Coding' ? 'Tag' : key}</span>
                      <select className={inputClass} value={filters[key]} onChange={(event) => updateFilter(key, event.target.value)}>
                        <option value="">Any</option>
                        {filterOptions[key].map((option) => <option key={option}>{option}</option>)}
                      </select>
                    </label>)}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={filters.selected} onChange={(event) => updateFilter('selected', event.target.checked)} />
                      Selected only
                    </label>
                    <button type="button" className="underline" onClick={() => setFilters(emptyBankFilters)}>Clear filters</button>
                  </div>
                  <p role="status" className="text-xs text-slate-600">{items.length} of {eligible.length} questions</p>
                  {items.length === 0 && <p className="text-sm text-slate-600">No matching questions.</p>}
                  <ul className="max-h-60 overflow-y-auto rounded border border-slate-300 p-2">
                    {items.map((item) => <li key={item.id}>
                      <label className="flex gap-2 py-1 text-sm">
                        <input type="checkbox" className="mt-1 self-start accent-brand-600" checked={ids.includes(item.id)} disabled={!item.assignable}
                          onChange={() => set((values) => toggle(values, item.id))} />
                        <span>{item.label}<span className="block text-xs text-slate-600">
                          {label === 'Aptitude' && item.topic + ' · '}{item.difficulty.toLowerCase()} · {item.company ?? 'Company not specified'}
                        </span></span>
                      </label>
                      {label === 'Coding' && <div className="ml-6 flex flex-wrap gap-1 pb-1">
                        {item.tags?.map((tag) => <span key={tag} className="rounded bg-slate-100 px-2 py-0.5 text-xs">{tag}</span>)}
                      </div>}
                      {label === 'Coding' && ids.includes(item.id) && (
                        <div className="mb-2 ml-6 max-w-36"><FormField label="Maximum marks" type="number" min={1} max={1000} required
                          value={codingMarks[item.id] ?? 10}
                          onChange={(event) => setCodingMarks((previous) => ({ ...previous, [item.id]: Number(event.target.value) }))} /></div>
                      )}
                    </li>)}
                  </ul>
                </fieldset>;
              })}
            </div>
            <AssessmentQuestionForms topics={bank.topics} aptitude={customAptitude} setAptitude={setCustomAptitude}
              coding={customCoding} setCoding={setCustomCoding} />
          </section>
        </fieldset>
        <Button type="submit" className="w-auto!" disabled={saving || !studentIds.length}>{saving ? 'Assigning…' : 'Create and assign test'}</Button>
      </form>}
    </section>
  );
}

