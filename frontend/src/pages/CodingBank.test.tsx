import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { jsonResponse, seedSession, sentJson } from '../test/helpers';
import { renderAt } from '../test/render';
import { CodingBank, ProblemEditor } from './CodingBank';

it('saves cases with the admin-selected visibility and preserves multiline input', async () => {
  seedSession('ADMIN');
  const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(200, [{ id: 't1', name: 'Arrays' }]));
  vi.stubGlobal('fetch', fetchMock);
  renderAt(<ProblemEditor />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Title'), 'Count lines');
  await user.type(screen.getByLabelText('Statement'), 'Print the number of input lines.');
  await user.click(screen.getByRole('button', { name: 'Save problem' }));
  expect(screen.getByText('An active problem needs a visible sample and a hidden test.')).toBeInTheDocument();
  expect(screen.getByLabelText('Question visibility')).toHaveValue('BOTH');
  await user.selectOptions(screen.getByLabelText('Question visibility'), 'ASSESSMENT_ONLY');
  await user.click(screen.getAllByLabelText('Visible sample')[0]);
  await user.type(screen.getAllByLabelText('Input')[0], 'a{Enter}b');
  await user.type(screen.getAllByLabelText('Expected output')[0], '2');
  fetchMock.mockResolvedValueOnce(jsonResponse(201, 'p1'));
  await user.click(screen.getByRole('button', { name: 'Save problem' }));
  expect(await screen.findByText('Count lines saved')).toBeInTheDocument();
  expect(sentJson(fetchMock, 1)).toMatchObject({ visibility: 'ASSESSMENT_ONLY', cases: [
    { input: 'a\nb', expectedOutput: '2', hidden: false }, { input: '', expectedOutput: '', hidden: true },
  ] });
});

it('links each student problem to its own editor and filters by difficulty', async () => {
  seedSession('STUDENT');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, [
    { id: 'p1', title: 'Sum', topic: 'Arithmetic', difficulty: 'EASY', active: true, solved: true },
    { id: 'p2', title: 'Merge arrays', topic: 'Arrays', difficulty: 'MEDIUM', active: true, solved: false },
  ])));
  renderAt(<CodingBank />);
  expect(await screen.findByText('Sum')).toHaveAttribute('href', '/practice/dsa/sum');
  expect(screen.getByRole('progressbar', { name: 'Problems solved' })).toHaveAttribute('value', '1');
  await userEvent.selectOptions(screen.getByLabelText('Difficulty'), 'MEDIUM');
  expect(screen.queryByText('Sum')).toBeNull();
  expect(screen.getByText('Merge arrays')).toHaveAttribute('href', '/practice/dsa/merge-arrays');
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search problems' }), 'sum');
  expect(screen.queryByText('Merge arrays')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('Sum')).toBeInTheDocument();
});

