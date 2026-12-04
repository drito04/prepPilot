import { screen } from '@testing-library/react';
import { Routes, Route } from 'react-router';
import { expect, it, vi } from 'vitest';
import { AptitudeAttemptPage } from './AptitudeAttemptPage';
import { renderAt } from '../test/render';
import { jsonResponse, seedSession } from '../test/helpers';

function openAttempt(status: string) {
  seedSession('STUDENT');
  const attempt = {
    attemptId: 'a1', examType: 'TEST', status, codingMax: 12, maxScore: 13, score: 9,
    expiresAt: '2026-12-04T10:05:00Z', serverTime: '2026-12-04T10:00:00Z',
    questions: [{ id: 'q1', statement: 'Choose one', options: [] }],
    progress: [{ questionId: 'q1', number: 1, status: 'UNANSWERED', markedForReview: false }],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, attempt)));
  renderAt(<Routes><Route path="/student/aptitude/attempts/:attemptId" element={<AptitudeAttemptPage />} /></Routes>,
    '/student/aptitude/attempts/a1');
}

it('opens the coding section with the same attempt ID', async () => {
  openAttempt('IN_PROGRESS');
  expect(await screen.findByRole('link', { name: /coding section/i })).toHaveAttribute('href', '/student/attempts/a1/coding');
});

it('shows the combined score after final submission', async () => {
  openAttempt('SUBMITTED');
  expect(await screen.findByText('9 / 13')).toBeInTheDocument();
});
