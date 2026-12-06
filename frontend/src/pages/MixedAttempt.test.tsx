import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route, useParams } from 'react-router';
import { expect, it, vi } from 'vitest';
import { AptitudeAttemptPage } from './AptitudeAttemptPage';
import { renderAt } from '../test/render';
import { jsonResponse, seedSession } from '../test/helpers';

function CodingDestination() {
  const { attemptId } = useParams();
  return <p>Coding for {attemptId}</p>;
}

function openAttempt(status: string, phase: string) {
  seedSession('STUDENT');
  const attempt = {
    attemptId: 'a1', examType: 'TEST', status, phase, codingMax: 12, maxScore: 13, score: 9,
    expiresAt: '2026-12-04T10:05:00Z', serverTime: '2026-12-04T10:00:00Z',
    questions: [{ id: 'q1', statement: 'Choose one', options: [] }],
    progress: [{ questionId: 'q1', number: 1, status: 'UNANSWERED', markedForReview: false }],
  };
  const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(200, attempt))
    .mockResolvedValueOnce(jsonResponse(200, { ...attempt, phase: 'CODING_READY' }));
  vi.stubGlobal('fetch', fetchMock);
  renderAt(<Routes>
    <Route path="/student/aptitude/attempts/:attemptId" element={<AptitudeAttemptPage />} />
    <Route path="/student/attempts/:attemptId/coding" element={<CodingDestination />} />
  </Routes>,
    '/student/aptitude/attempts/a1');
  return fetchMock;
}

it('opens coding for the same attempt after aptitude is finished', async () => {
  const fetchMock = openAttempt('IN_PROGRESS', 'APTITUDE');
  const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Finish aptitude' }));
    expect(fetchMock.mock.calls[1][0]).toBe('/api/aptitude/attempts/a1/submit');
    expect(await screen.findByText('Coding for a1')).toBeInTheDocument();
  } finally {
    confirmation.mockRestore();
  }
});

it('shows the combined score after final submission', async () => {
  openAttempt('SUBMITTED', 'FINISHED');
  expect(await screen.findByText('9 / 13')).toBeInTheDocument();
});

