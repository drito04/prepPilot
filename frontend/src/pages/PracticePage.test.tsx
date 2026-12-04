import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { jsonResponse, seedSession, sentJson } from '../test/helpers';
import { renderAt } from '../test/render';
import { PracticePage } from './PracticePage';

it('runs a sample, saves only submissions, and restores the draft and server history on return', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const problem = { title: 'Sum of Two Integers', statement: 'Print the sum.', constraints: '',
    samples: [{ sortOrder: 1, input: '2 3', expectedOutput: '5' }], hiddenTestCaseCount: 2 };
  const submission = { id: 's1', createdAt: '2026-12-02T10:00:00Z', verdict: 'WRONG_ANSWER', testsPassed: 1, testsTotal: 3 };
  fetchMock.mockResolvedValueOnce(jsonResponse(200, problem)).mockResolvedValueOnce(jsonResponse(200, []));
  const page = renderAt(<PracticePage />, '/student/practice');
  const editor = await screen.findByLabelText('Python 3 solution');
  const user = userEvent.setup();
  await user.clear(editor);
  await user.type(editor, 'print(5)');
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { verdict: 'ACCEPTED', testsPassed: 1, testsTotal: 1,
    samples: [{ sortOrder: 1, output: '5', verdict: 'ACCEPTED' }] }));
  await user.click(screen.getByRole('button', { name: 'Run' }));
  expect(await screen.findByText(/Sample run · accepted · 1\/1 passed/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[2][0]).toBe('/api/coding/run');
  expect(screen.getByText('No submissions yet.')).toBeInTheDocument();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, submission));
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(/Submission · wrong answer · 1\/3 passed/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[3][0]).toBe('/api/coding/submit');
  expect(sentJson(fetchMock, 3)).toMatchObject({ sourceCode: 'print(5)' });
  page.unmount();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, problem)).mockResolvedValueOnce(jsonResponse(200, [submission]));
  renderAt(<PracticePage />, '/student/practice');
  expect(await screen.findByLabelText('Python 3 solution')).toHaveValue('print(5)');
  expect(within(screen.getByRole('list')).getByText('wrong answer · 1/3 passed')).toBeInTheDocument();
});
