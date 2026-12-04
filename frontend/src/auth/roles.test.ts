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
  it('links students to their dashboard, coding practice, profile and aptitude', () => {
    expect(navFor('STUDENT').map((item) => item.to)).toEqual(['/student', '/student/practice', '/student/profile', '/student/aptitude']);
  });
});
