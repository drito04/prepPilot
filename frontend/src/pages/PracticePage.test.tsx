import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { jsonResponse, seedSession, sentJson } from '../test/helpers';
import { renderAt } from '../test/render';
import { PracticePage } from './PracticePage';
import { Routes, Route } from 'react-router';

function openProblem() {
  return renderAt(<Routes><Route path="/student/practice/:problemId" element={<PracticePage />} /></Routes>, '/student/practice/p1');
}

it('runs a sample, saves only submissions, and restores the draft and server history on return', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const problem = { title: 'Sum of Two Integers', statement: 'Print the sum.', constraints: '',
    samples: [{ sortOrder: 1, input: '2 3', expectedOutput: '5' }], hiddenTestCaseCount: 2 };
  const submission = { id: 's1', createdAt: '2026-12-02T10:00:00Z', verdict: 'WRONG_ANSWER', testsPassed: 1, testsTotal: 3 };
  fetchMock.mockResolvedValueOnce(jsonResponse(200, problem)).mockResolvedValueOnce(jsonResponse(200, []));
  const page = openProblem();
  const editor = await screen.findByLabelText('Python 3 solution');
  const user = userEvent.setup();
  await user.clear(editor);
  await user.type(editor, 'print(5)');
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { verdict: 'ACCEPTED', testsPassed: 1, testsTotal: 1,
    samples: [{ sortOrder: 1, output: '5', verdict: 'ACCEPTED' }] }));
  await user.click(screen.getByRole('button', { name: 'Run' }));
  expect(await screen.findByText(/Sample run · accepted · 1\/1 passed/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[2][0]).toBe('/api/coding/run');
  await user.click(screen.getByRole('tab', { name: 'Submissions' }));
  expect(screen.getByText('No submissions yet.')).toBeVisible();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, submission));
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(/Submission · wrong answer · 1\/3 passed/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[3][0]).toBe('/api/coding/submit');
  expect(sentJson(fetchMock, 3)).toMatchObject({ sourceCode: 'print(5)' });
  page.unmount();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, problem)).mockResolvedValueOnce(jsonResponse(200, [submission]));
  openProblem();
  expect(await screen.findByLabelText('Python 3 solution')).toHaveValue('print(5)');
  await user.click(screen.getByRole('tab', { name: 'Submissions' }));
  expect(within(screen.getByRole('list')).getByText('wrong answer · 1/3 passed')).toBeInTheDocument();
});

it('keeps the editor usable when submission history fails and only retries history', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(jsonResponse(200, { title: 'Echo', statement: 'Echo a line.', samples: [] }))
    .mockResolvedValueOnce(jsonResponse(503, { message: 'History unavailable' }))
    .mockResolvedValueOnce(jsonResponse(200, []));
  vi.stubGlobal('fetch', fetchMock);
  openProblem();

  const user = userEvent.setup();
  expect(await screen.findByLabelText('Python 3 solution')).not.toBeDisabled();
  await user.click(screen.getByRole('tab', { name: 'Submissions' }));
  await user.click(await screen.findByRole('button', { name: 'Retry history' }));
  expect(await screen.findByText('No submissions yet.')).toBeVisible();
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    '/api/coding-problems/p1', '/api/submissions?problemId=p1', '/api/submissions?problemId=p1',
  ]);
});

it('keeps drafts separate and sends the selected language to the judge', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(200, {
    title: 'Echo', samples: [], hiddenTestCaseCount: 1,
  })).mockResolvedValueOnce(jsonResponse(200, []));
  vi.stubGlobal('fetch', fetchMock);
  openProblem();
  const selector = await screen.findByLabelText('Language');
  const user = userEvent.setup();
  await user.selectOptions(selector, 'JAVA');
  const java = screen.getByLabelText('Java solution');
  await user.clear(java);
  await user.type(java, 'broken');
  await user.selectOptions(selector, 'CPP');
  expect((screen.getByLabelText('C++ solution') as HTMLTextAreaElement).value).toContain('int main');
  await user.selectOptions(selector, 'JAVA');
  expect(screen.getByLabelText('Java solution')).toHaveValue('broken');
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { verdict: 'COMPILE_ERROR', testsPassed: 0,
    testsTotal: 1, samples: [], compileOutput: 'Syntax error' }));
  await user.click(screen.getByRole('button', { name: 'Run' }));
  expect(await screen.findByText('Syntax error')).toBeInTheDocument();
  expect(sentJson(fetchMock, 2)).toMatchObject({ language: 'JAVA', sourceCode: 'broken' });
});

it('submits through the current exam attempt and displays the awarded marks', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(jsonResponse(200, {
      phase: 'CODING', serverTime: '2026-12-04T10:00:00Z', expiresAt: '2026-12-04T10:05:00Z',
    }))
    .mockResolvedValueOnce(jsonResponse(200, { title: 'Echo', samples: [], hiddenTestCaseCount: 2 }))
    .mockResolvedValueOnce(jsonResponse(200, []));
  vi.stubGlobal('fetch', fetchMock);
  renderAt(<Routes><Route path="/student/attempts/:attemptId/coding/:problemId" element={<PracticePage />} /></Routes>,
    '/student/attempts/a1/coding/p1');
  const editor = await screen.findByLabelText('Python 3 solution');
  expect(fetchMock.mock.calls[0][0]).toBe('/api/aptitude/attempts/a1');
  expect(fetchMock.mock.calls[1][0]).toBe('/api/attempts/a1/coding/p1');
  expect(fetchMock.mock.calls[2][0]).toBe('/api/attempts/a1/coding/p1/history');
  const user = userEvent.setup();
  await user.clear(editor);
  await user.type(editor, 'print(5)');
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { id: 's1', language: 'PYTHON', verdict: 'WRONG_ANSWER',
    testsPassed: 2, testsTotal: 3, awardedMarks: 8, maxMarks: 12 }));
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(/Submission.*8\/12 marks/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[3][0]).toBe('/api/attempts/a1/coding/p1/submit');
});

