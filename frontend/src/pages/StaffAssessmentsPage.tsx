import { useEffect, useState, type FormEvent } from 'react';
import { assessmentBank, assignAssessment, downloadResume, staffStudents, type AssessmentBank, type CampusProfile } from '../api/campus';
import { AssessmentQuestionForms, type AptitudeDraft, type CodingDraft } from '../components/AssessmentQuestionForms';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { PageTitle } from '../components/PageTitle';

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';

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
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const result = await assignAssessment({
        title: fields.get('title'), durationMinutes: Number(fields.get('durationMinutes')),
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
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <PageTitle title="Assign assessments" description="Choose students and build a timed assessment with aptitude and coding questions." />
      {error && <Alert variant="error">{error}</Alert>}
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
              <FormField label="Coding time (minutes)" name="codingDurationMinutes" type="number" required min={1} max={180} defaultValue={30} />
            </div>
            <p className="text-sm text-slate-600">Choose at least one of each question type. Set the maximum marks for each coding problem. Aptitude questions are worth 1 mark each.</p>
            <div className="grid gap-4 lg:grid-cols-2">
              {[{ label: 'Aptitude', items: bank.aptitude, ids: aptitudeIds, set: setAptitudeIds },
                { label: 'Coding', items: bank.coding, ids: codingIds, set: setCodingIds }].map(({ label, items, ids, set }) => (
                <div key={label} className="space-y-2">
                  <h3 className="text-sm font-semibold">{label} bank · {ids.length} selected</h3>
                  {items.length === 0 && <p className="text-sm text-slate-600">No eligible questions. Add a custom question below.</p>}
                  <ul className="max-h-60 overflow-y-auto rounded border border-slate-300 p-2">
                    {items.map((item) => <li key={item.id}>
                      <label className="flex gap-2 py-1 text-sm">
                        <input type="checkbox" className="mt-1 self-start accent-brand-600" checked={ids.includes(item.id)}
                          onChange={() => set((values) => toggle(values, item.id))} />
                        <span>{item.topic}<span className="block text-xs text-slate-600">{item.difficulty.toLowerCase()} · {item.company ?? 'Company not specified'}</span></span>
                      </label>
                      {label === 'Coding' && ids.includes(item.id) && (
                        <div className="mb-2 ml-6 max-w-36"><FormField label="Maximum marks" type="number" min={1} max={1000} required
                          value={codingMarks[item.id] ?? 10}
                          onChange={(event) => setCodingMarks((previous) => ({ ...previous, [item.id]: Number(event.target.value) }))} /></div>
                      )}
                    </li>)}
                  </ul>
                </div>
              ))}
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

