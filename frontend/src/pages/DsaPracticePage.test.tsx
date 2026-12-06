import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { expect, it, vi } from 'vitest';
import { twoSumProblemId } from '../lib/codingPaths';
import { jsonResponse, seedSession, sentJson } from '../test/helpers';
import { renderAt } from '../test/render';
import { DsaPracticePage } from './DsaPracticePage';

it('opens the seeded question by slug and runs a sample from the focused editor', async () => {
  seedSession('STUDENT');
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(jsonResponse(200, {
      title: 'Two Sum', statement: 'Find a pair.', hiddenTestCaseCount: 4,
      samples: [
        { sortOrder: 1, input: '2 8\n3 5', expectedOutput: '0 1' },
        { sortOrder: 2, input: '3 4\n1 2 3', expectedOutput: '0 2' },
      ],
    }))
    .mockResolvedValueOnce(jsonResponse(200, []))
    .mockResolvedValueOnce(jsonResponse(200, { verdict: 'ACCEPTED', testsPassed: 2, testsTotal: 2, samples: [] }));
  vi.stubGlobal('fetch', fetchMock);
  renderAt(<Routes><Route path="/practice/dsa/:slug" element={<DsaPracticePage />} /></Routes>, '/practice/dsa/two-sum');

  expect(await screen.findByRole('heading', { name: /Two Sum/ })).toBeVisible();
  expect(fetchMock.mock.calls[0][0]).toBe('/api/coding-problems/' + twoSumProblemId);
  expect(within(screen.getByRole('region', { name: 'Problem workspace' })).getByText('Example 1')).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: /Peer Solutions/ }));
  expect(screen.getByText('Peer solutions will appear here when they are available.')).toBeVisible();
  await user.click(screen.getByRole('tab', { name: /Problem/ }));
  const drawer = screen.getByRole('region', { name: 'Test case drawer' });
  await user.click(within(drawer).getByRole('button', { name: 'Case 2' }));
  expect(within(drawer).getByText('0 2')).toBeVisible();
  await user.click(within(drawer).getByRole('tab', { name: 'Hidden' }));
  expect(within(drawer).getByText(/checks 4 hidden cases/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Run' }));
  expect(await within(drawer).findByText('Sample run · accepted · 2/2 passed')).toBeVisible();
  expect(sentJson(fetchMock, 2)).toMatchObject({ problemId: twoSumProblemId, language: 'CPP' });
});
