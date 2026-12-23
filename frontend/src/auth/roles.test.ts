import { describe, expect, it } from 'vitest';
import type { Role } from '../api/types';
import { destinationFor, homePathFor, navFor } from './roles';

it('keeps an interview invitation after login under the signed-in role', () => {
  const id = 'b1400000-0000-4000-8000-000000000009';
  expect(destinationFor('ADMIN', `/student/interviews/${id}`)).toBe(`/admin/interviews/${id}`);
  expect(destinationFor('STUDENT', `/student/interviews/${id}`)).toBe(`/student/interviews/${id}`);
  expect(destinationFor('STUDENT', 'https://attacker.example')).toBe('/student');
});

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
  it('links students to dashboard, coding practice, profile, aptitude and resume', () => {
    expect(navFor('STUDENT').map((item) => item.to)).toEqual([
      '/student',
      '/student/practice',
      '/student/profile',
      '/student/aptitude',
      '/student/assigned-tests',
      '/student/resume',
      '/student/company-matches',
      '/student/interviews',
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

  it('does not show aptitude navigation to admins', () => {
    expect(navFor('ADMIN').map((item) => item.to))
      .not.toContain('/student/aptitude');
  });

  it('does not show aptitude navigation to interviewers', () => {
    expect(navFor('INTERVIEWER').map((item) => item.to))
      .not.toContain('/student/aptitude');
  });
});
