import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { Role } from './api/types';
import { jsonResponse, seedSession } from './test/helpers';
import { renderAt } from './test/render';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    jsonResponse(200, {
      id: 'student-1',
      name: 'Test Student',
      department: null,
      rollNumber: null,
      cgpa: null,
      tenthMarks: null,
      twelfthMarks: null,
      hasResume: false,
      hasPhoto: false,
      complete: false,
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
});

describe('App routes', () => {
  it('shows dashboard practice links and the profile status returned by the backend', async () => {
    seedSession('STUDENT');
    renderAt(<App />, '/student');

    const main = screen.getByRole('main');
    expect(main.querySelector('a[href="/student/practice"]')).toHaveTextContent('Coding practice');
    expect(main.querySelector('a[href="/student/aptitude"]')).toHaveTextContent('Aptitude');
    expect(await screen.findByText('Profile incomplete')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/me/campus-profile', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }));
  });

  it('serves the landing page and keeps coding practice behind login', async () => {
    renderAt(<App />, '/');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Practice for the interview you want.');
    const [start] = screen.getAllByRole('link', { name: 'Start practicing' });
    expect(start).toHaveAttribute('href', '/student/practice');
    expect(screen.getByRole('link', { name: 'Practice aptitude' })).toHaveAttribute('href', '/student/aptitude');
    fireEvent.click(start);
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it.each<[Role, string]>([
    ['STUDENT', '/student'],
    ['STUDENT', '/student/profile'],
    ['INTERVIEWER', '/interviewer'],
    ['ADMIN', '/admin'],
  ])('shows the header and log out button for %s on %s', async (role, path) => {
    seedSession(role);
    renderAt(<App />, path);
    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('does not show the header on the login page', () => {
    renderAt(<App />, '/login');
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('shows the resume page to a student', async () => {
    seedSession('STUDENT');
    renderAt(<App />, '/student/resume');

    expect(await screen.findByRole('heading', { name: 'My Resume' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Resume Builder' })).toBeInTheDocument();
  });
});
