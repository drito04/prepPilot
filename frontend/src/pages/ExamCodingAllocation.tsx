import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { request } from '../api/client';
import { Button } from '../components/Button';

interface Problem { id: string; title: string; active: boolean; visibility: 'PRACTICE' | 'ASSESSMENT_ONLY' | 'BOTH' }
export function ExamCodingAllocation() {
  const { examId: routeId } = useParams();
  const [examId, setExamId] = useState(routeId ?? '');
  const [exams, setExams] = useState<{id: string; title: string}[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [problemId, setProblemId] = useState('');
  const [marks, setMarks] = useState('12');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let current = true;
    request<{id: string; title: string}[]>('/api/admin/coding-exams').then(rows => {
      if (current) setExams(rows);
    }).catch(err => { if (current) setMessage(err.message); });
    request<Problem[]>('/api/admin/coding-problems').then(rows => {
      if (current) {
        const active = rows.filter(p => p.active && p.visibility !== 'PRACTICE');
        setProblems(active);
        setProblemId(active[0]?.id ?? '');
        if (!active.length) setMessage('Add an active assessment-only or both-use problem to the bank first.');
      }
    }).catch(err => { if (current) setMessage(err.message); });
    return () => { current = false; };
  }, []);
  return <form className="max-w-lg space-y-4" onSubmit={async e => {
    e.preventDefault();
    setSaving(true); setMessage('');
    try {
      await request('/api/admin/exams/' + examId + '/coding-problems/' + problemId, {
        method: 'PUT', body: { maxMarks: Number(marks) },
      });
      setMessage('Saved ' + marks + ' marks for ' + problems.find(p => p.id === problemId)?.title + '.');
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Unable to save allocation.'); }
    finally { setSaving(false); }
  }}>
    <h1 className="text-2xl font-semibold">Assign coding marks</h1>
    <fieldset disabled={saving} className="space-y-4">
      <label className="block">Exam <select required value={examId} onChange={e => setExamId(e.target.value)}>
        <option value="">Choose an exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
      <label className="block">Coding problem <select required value={problemId} onChange={e => setProblemId(e.target.value)}>
        {problems.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <label className="block">Maximum marks <input required type="number" min="1" step="1" value={marks}
        onChange={e => setMarks(e.target.value)} /></label>
      <Button disabled={!examId || !problemId} type="submit">Save allocation</Button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
