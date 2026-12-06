import { type Dispatch, type SetStateAction } from 'react';
import type { AssessmentBank } from '../api/campus';
import { FormField } from './FormField';

type Topic = AssessmentBank['topics'][number];
type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
interface Common {
  key: string;
  topicId: string;
  difficulty: Difficulty;
  statement: string;
  company: string;
}
export interface AptitudeDraft extends Common {
  type: 'MCQ' | 'FILL_IN';
  options: string[];
  correctOption: number;
  correctText: string;
  explanation: string;
}
export interface CodingDraft extends Common {
  title: string;
  maxMarks: number;
  constraints: string;
  cases: { input: string; expectedOutput: string; hidden: boolean }[];
}

const field = 'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm';
const link = 'text-sm font-medium text-brand-700 underline disabled:opacity-50';

function basic(topics: Topic[]): Common {
  return { key: crypto.randomUUID(), topicId: topics[0]?.id ?? '', difficulty: 'EASY', statement: '', company: '' };
}

export function AssessmentQuestionForms({ topics, aptitude, setAptitude, coding, setCoding }: {
  topics: Topic[];
  aptitude: AptitudeDraft[];
  setAptitude: Dispatch<SetStateAction<AptitudeDraft[]>>;
  coding: CodingDraft[];
  setCoding: Dispatch<SetStateAction<CodingDraft[]>>;
}) {
  const aptitudeTopics = topics.filter((topic) => topic.category !== 'CODING');
  const codingTopics = topics.filter((topic) => topic.category === 'CODING');

  function updateAptitude(key: string, changes: Partial<AptitudeDraft>) {
    setAptitude((items) => items.map((item) => item.key === key ? { ...item, ...changes } : item));
  }

  function updateCoding(key: string, changes: Partial<CodingDraft>) {
    setCoding((items) => items.map((item) => item.key === key ? { ...item, ...changes } : item));
  }

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-semibold">Custom questions</h3>
      <div className="flex flex-wrap gap-4">
        <button type="button" className={link} disabled={!aptitudeTopics.length || aptitude.length >= 250}
          onClick={() => setAptitude((items) => [...items, {
            ...basic(aptitudeTopics), type: 'MCQ', options: ['', '', '', ''], correctOption: 1,
            correctText: '', explanation: '',
          }])}>Add aptitude question</button>
        <button type="button" className={link} disabled={!codingTopics.length || coding.length >= 25}
          onClick={() => setCoding((items) => [...items, {
            ...basic(codingTopics), title: '', maxMarks: 10, constraints: '',
            cases: [{ input: '', expectedOutput: '', hidden: false }, { input: '', expectedOutput: '', hidden: true }],
          }])}>Add coding problem</button>
      </div>

      {aptitude.map((item, index) => (
        <div key={item.key} className="space-y-3 rounded-lg border border-slate-300 p-4">
          <div className="flex justify-between gap-2">
            <h4 className="font-medium">Aptitude question {index + 1}</h4>
            <button type="button" className={link} onClick={() => setAptitude((items) => items.filter((draft) => draft.key !== item.key))}>Remove</button>
          </div>
          <CommonFields item={item} topics={aptitudeTopics} onChange={(value) => updateAptitude(item.key, value)} />
          <label className="block space-y-1 text-sm">Question type
            <select className={field} value={item.type} onChange={(e) => updateAptitude(item.key, { type: e.target.value as AptitudeDraft['type'] })}>
              <option value="MCQ">Multiple choice</option><option value="FILL_IN">Fill in the blank</option>
            </select>
          </label>
          {item.type === 'MCQ' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {item.options.map((option, i) => <FormField key={i} label={`Option ${i + 1}`} value={option} required maxLength={2000}
                onChange={(e) => updateAptitude(item.key, { options: item.options.map((text, pos) => pos === i ? e.target.value : text) })} />)}
              <label className="space-y-1 text-sm">Correct option
                <select className={field} value={item.correctOption} onChange={(e) => updateAptitude(item.key, { correctOption: Number(e.target.value) })}>
                  {item.options.map((_, i) => <option key={i} value={i + 1}>Option {i + 1}</option>)}
                </select>
              </label>
            </div>
          ) : <FormField label="Accepted answer" required maxLength={500} value={item.correctText}
            onChange={(e) => updateAptitude(item.key, { correctText: e.target.value })}
            hint="Grading ignores letter case and spaces at the beginning or end." />}
          <FormField label="Explanation (optional)" maxLength={8000} value={item.explanation}
            onChange={(e) => updateAptitude(item.key, { explanation: e.target.value })} />
        </div>
      ))}

      {coding.map((item, index) => (
        <div key={item.key} className="space-y-3 rounded-lg border border-slate-300 p-4">
          <div className="flex justify-between gap-2">
            <h4 className="font-medium">Coding problem {index + 1}</h4>
            <button type="button" className={link} onClick={() => setCoding((items) => items.filter((draft) => draft.key !== item.key))}>Remove</button>
          </div>
          <FormField label="Problem title" value={item.title} required maxLength={200} onChange={(e) => updateCoding(item.key, { title: e.target.value })} />
          <FormField label="Maximum marks" type="number" min={1} max={1000} required value={item.maxMarks}
            onChange={(e) => updateCoding(item.key, { maxMarks: Number(e.target.value) })} />
          <CommonFields item={item} topics={codingTopics} onChange={(value) => updateCoding(item.key, value)} />
          <label className="block space-y-1 text-sm">Constraints (optional)
            <textarea className={field} rows={2} maxLength={8000} value={item.constraints}
              onChange={(e) => updateCoding(item.key, { constraints: e.target.value })} />
          </label>
          {item.cases.map((test, i) => (
            <fieldset key={i} className="grid gap-3 rounded border border-slate-300 p-3 sm:grid-cols-2">
              <legend className="px-1 text-sm font-medium">{i === 0 ? 'Visible sample' : `Hidden test ${i}`}</legend>
              {(['input', 'expectedOutput'] as const).map((part) => (
                <label className="space-y-1 text-sm" key={part}>{part === 'input' ? 'Input' : 'Expected output'}
                  <textarea className={`${field} font-mono`} rows={3} value={test[part]} maxLength={16000}
                    required={part === 'expectedOutput'} onChange={(e) => updateCoding(item.key, {
                      cases: item.cases.map((entry, pos) => pos === i ? { ...entry, [part]: e.target.value } : entry),
                    })} />
                </label>
              ))}
              {i > 1 && <button type="button" className={`${link} justify-self-start`}
                onClick={() => updateCoding(item.key, { cases: item.cases.filter((_, pos) => pos !== i) })}>Remove hidden test</button>}
            </fieldset>
          ))}
          <button type="button" className={link} disabled={item.cases.length >= 25}
            onClick={() => updateCoding(item.key, { cases: [...item.cases, { input: '', expectedOutput: '', hidden: true }] })}>Add hidden test</button>
        </div>
      ))}
    </section>
  );
}

function CommonFields({ item, topics, onChange }: {
  item: Common;
  topics: Topic[];
  onChange: (value: Partial<Common>) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm">Topic
          <select className={field} required value={item.topicId} onChange={(e) => onChange({ topicId: e.target.value })}>
            {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm">Difficulty
          <select className={field} value={item.difficulty} onChange={(e) => onChange({ difficulty: e.target.value as Difficulty })}>
            <option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
          </select>
        </label>
        <FormField label="Company (optional)" value={item.company} maxLength={100}
          onChange={(e) => onChange({ company: e.target.value })} />
      </div>
      <label className="block space-y-1 text-sm">Question prompt
        <textarea className={field} rows={3} required maxLength={8000} value={item.statement}
          onChange={(e) => onChange({ statement: e.target.value })} />
      </label>
    </>
  );
}

