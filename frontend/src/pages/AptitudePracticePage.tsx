import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { createPractice, listPracticeQuestions, type PracticeQuestion } from '../api/aptitude';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { PageTitle } from '../components/PageTitle';

const companyLabels: Record<string, string> = {
  'tcs-nqt': 'TCS NQT',
  cognizant: 'Cognizant',
  ltimindtree: 'LTIMindtree',
};

const fieldStyle = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';

export function AptitudePracticePage() {
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [company, setCompany] = useState('');
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');
  const [duration, setDuration] = useState('30');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    listPracticeQuestions().then(
      (items) => { if (active) setQuestions(items); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, []);

  const topics = [...new Set(questions?.map((question) => question.topic))];
  const term = search.trim().toLowerCase();
  const visible = questions?.filter((question) =>
    (!company || question.companies.includes(company)) &&
    (!topic || question.topic === topic) &&
    (!term || question.topic.toLowerCase().includes(term) ||
      question.difficulty.toLowerCase().includes(term) ||
      question.companies.some((tag) => (companyLabels[tag] ?? tag).toLowerCase().includes(term))),
  );

  function toggle(id: string) {
    setSelected((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected.length) return;
    setError('');
    setStarting(true);
    try {
      const attempt = await createPractice(selected, Number(duration));
      navigate(`/student/aptitude/attempts/${attempt.attemptId}`);
    } catch (failure) {
      setError((failure as Error).message);
      setStarting(false);
    }
  }

  return (
    <section className="space-y-5">
      <PageTitle title="Aptitude practice" description="Select questions and set a timer to build your own quiz." />
      {error && <Alert variant="error">{error}</Alert>}
      <form onSubmit={(event) => void start(event)} className="space-y-4">
        <fieldset disabled={starting} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium sm:col-span-2">
            <span>Search by topic, difficulty, or company</span>
            <input type="search" className={fieldStyle} value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>Company</span>
            <select className={fieldStyle} value={company} onChange={(event) => setCompany(event.target.value)}>
              <option value="">All companies</option>
              {Object.entries(companyLabels).map(([tag, name]) => <option key={tag} value={tag}>{name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>Topic</span>
            <select className={fieldStyle} value={topic} onChange={(event) => setTopic(event.target.value)}>
              <option value="">All topics</option>
              {topics.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </fieldset>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="mr-auto text-sm">
            <p className="font-semibold">{selected.length} selected</p>
            {selected.length > 0 && (
              <button type="button" disabled={starting} onClick={() => setSelected([])}
                className="text-brand-700 underline disabled:opacity-60">Clear selection</button>
            )}
          </div>
          <label className="space-y-1 text-sm font-medium">
            <span>Timer (minutes)</span>
            <input type="number" min={1} max={180} step={1} required value={duration} disabled={starting}
              onChange={(event) => setDuration(event.target.value)} className={`${fieldStyle} block w-32`} />
          </label>
          <Button type="submit" className="w-auto!" disabled={starting || !selected.length}>
            {starting ? 'Starting…' : 'Start practice'}
          </Button>
        </div>

        {!questions && !error && <p role="status">Loading questions…</p>}
        {visible && <p className="text-sm text-slate-600">{visible.length} matching questions</p>}
        {visible?.length === 0 && <p>Try a different search or filter.</p>}
        <ul className="space-y-2">
          {visible?.map((question) => (
            <li key={question.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-500">
                <input type="checkbox" className="mt-1 size-4 shrink-0 accent-brand-600" disabled={starting}
                  checked={selected.includes(question.id)} onChange={() => toggle(question.id)} />
                <span className="min-w-0 space-y-1">
                  <span className="block text-sm font-medium">{question.topic}</span>
                  <span className="block text-xs text-slate-600">
                    {[question.difficulty.toLowerCase(), ...(question.companies.length ? question.companies.map((tag) => companyLabels[tag] ?? tag) : ['Company not specified'])].join(' · ')}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </form>
    </section>
  );
}

