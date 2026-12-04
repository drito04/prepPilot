import { describe, expect, it } from 'vitest';
import type { Role } from '../api/types';
import { homePathFor, navFor } from './roles';

describe('homePathFor', () => {
  it.each<[Role, string]>([
    ['STUDENT', '/student'],
    ['INTERVIEWER', '/interviewer'],
    ['ADMIN', '/admin'],
  ])('maps %s to %s', (role, path) => {
    expect(homePathFor(role)).toBe(path);
  });
});

describe('navFor', () => {
  it('links students to dashboard, practice, profile and resume', () => {
    expect(navFor('STUDENT').map((item) => item.to)).toEqual([
      '/student',
      '/student/practice',
      '/student/profile',
      '/student/resume',
    ]);
  });

  it('does not show resume navigation to admins', () => {
    expect(navFor('ADMIN').map((item) => item.to))
      .not.toContain('/student/resume');
  });

  it('does not show resume navigation to interviewers', () => {
    expect(navFor('INTERVIEWER').map((item) => item.to))
      .not.toContain('/student/resume');
  });
});