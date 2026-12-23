import type { Role } from '../api/types';
import { isDsaQuestionPath } from '../lib/codingPaths';

export interface NavItem {
  to: string;
  label: string;
  /** Match the path exactly, so "Dashboard" is not highlighted on /student/profile. */
  end?: boolean;
}

export function homePathFor(role: Role): string {
  switch (role) {
    case 'STUDENT':
      return '/student';
    case 'INTERVIEWER':
      return '/interviewer';
    case 'ADMIN':
      return '/admin';
  }
}

export function loginReturnPath(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '';
  const origin = 'https://preppilot.invalid';
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || (!/^\/(student|interviewer|admin)(?:\/|$)/.test(url.pathname) && !isDsaQuestionPath(url.pathname))) return '';
    return url.pathname + url.search + url.hash;
  } catch {
    return '';
  }
}

export function destinationFor(role: Role, requested: unknown) {
  const home = homePathFor(role);
  const safe = loginReturnPath(requested);
  const path = safe.split(/[?#]/, 1)[0];
  if (/^\/(student|interviewer|admin)\/interviews\/[0-9a-f-]{36}$/i.test(path)) {
    return home + safe.slice(safe.indexOf('/interviews/'));
  }
  return path === home || path.startsWith(home + '/') || (role === 'STUDENT' && isDsaQuestionPath(path)) ? safe : home;
}

export function navFor(role: Role): NavItem[] {
  switch (role) {
    case 'STUDENT':
      return [
        { to: '/student', label: 'Dashboard', end: true },
        { to: '/student/practice', label: 'Coding practice' },
        { to: '/student/profile', label: 'Profile' },
        { to: '/student/aptitude', label: 'Aptitude' },
        { to: '/student/assigned-tests', label: 'Assigned tests' },
        { to: '/student/resume', label: 'Resume' },
        { to: '/student/company-matches', label: 'Company matches' },
        { to: '/student/interviews', label: 'Live interviews' },
      ];
    case 'INTERVIEWER':
      return [{ to: '/interviewer', label: 'Dashboard', end: true },
        { to: '/interviewer/interviews', label: 'Live interviews' },
        { to: '/interviewer/assessments', label: 'Assessments' }];
    case 'ADMIN':
      return [{ to: '/admin', label: 'Dashboard', end: true },
        { to: '/admin/interviews', label: 'Live interviews' },
        { to: '/admin/assessments', label: 'Assessments' },
        { to: '/admin/assessment-reviews', label: 'Assessment reviews' },
        { to: '/admin/company-jobs', label: 'Company jobs' },
      ];
  }
}
