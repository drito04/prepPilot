import { screen } from '@testing-library/react';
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
  it('connects every student section through the dashboard', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { exists: false }));
    seedSession('STUDENT');
    renderAt(<App />, '/student');
    expect(await screen.findByRole('link', { name: 'Create Resume' })).toHaveAttribute('href', '/student/resume');
    for (const [name, href] of [
      ['Start coding practice', '/student/practice'],
      ['Start aptitude practice', '/student/aptitude'],
      ['Take assessments', '/student/aptitude?section=test'],
      ['Complete your profile', '/student/profile'],
      ['Build your resume', '/student/resume'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it.each<[Role, string]>([['ADMIN', '/admin'], ['INTERVIEWER', '/interviewer']])(
    'keeps assessment management accessible from the %s dashboard', async (role, path) => {
      seedSession(role);
      renderAt(<App />, path);
      expect(await screen.findByRole('link', { name: 'Manage assessments' })).toHaveAttribute('href', `${path}/assessments`);
      expect(screen.queryByRole('link', { name: 'Build your resume' })).not.toBeInTheDocument();
    },
  );

  it.each<[Role, string]>([
    ['STUDENT', '/student'],
    ['STUDENT', '/student/profile'],
    ['STUDENT', '/student/resume'],
    ['INTERVIEWER', '/interviewer'],
    ['ADMIN', '/admin'],
  ])('shows the header and log out button for %s on %s', async (role, path) => {
    seedSession(role);
    renderAt(<App />, path);

    expect(
      await screen.findByRole('button', { name: 'Log out' }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
  });

  it('does not show the header on the login page', () => {
    renderAt(<App />, '/login');

    expect(
      screen.queryByRole('button', { name: 'Log out' }),
    ).not.toBeInTheDocument();
  });

  it('shows the resume page to a student', async () => {
    seedSession('STUDENT');
    renderAt(<App />, '/student/resume');

    expect(
      await screen.findByRole('heading', { name: 'My Resume' }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Resume Builder' }),
    ).toBeInTheDocument();
  });

  it.each<Role>(['ADMIN', 'INTERVIEWER'])(
    'does not allow %s to access the student resume page',
    async (role) => {
      seedSession(role);
      renderAt(<App />, '/student/resume');

      expect(
        await screen.findByRole('heading'),
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('heading', { name: 'My Resume' }),
      ).not.toBeInTheDocument();
    },
  );
});
