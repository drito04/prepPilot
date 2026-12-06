import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { navFor } from '../auth/roles';
import { unreadAssignments } from '../api/aptitude';
import { useAuth } from '../auth/useAuth';
import { motionAllowed, useMediaQuery } from '../hooks/useMediaQuery';
import { useAssignedAssessment } from '../hooks/useAssignedAssessment';
import { leaveAssessmentFullscreen } from '../lib/assessmentFullscreen';
import { AssessmentGuard } from './AssessmentGuard';
import { Logo } from './Logo';
import { isDsaQuestionPath } from '../lib/codingPaths';

const themeKey = 'preppilot-theme';
const navIcons: Record<string, string> = {
  Dashboard: '▦',
  'Coding practice': '⌘',
  Profile: '♙',
  Aptitude: '✓',
  Assessments: '▤',
  'Assigned tests': '▣',
};

export function Layout() {
  const { user, signOut, accountMenu } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { attemptId, canShowPage } = useAssignedAssessment(user?.role === 'STUDENT' ? user.id : undefined);
  useEffect(() => {
    if (!attemptId && !/^\/student\/(?:aptitude\/attempts\/[^/]+|attempts\/[^/]+\/coding(?:\/[^/]+)?)\/?$/.test(pathname)) {
      leaveAssessmentFullscreen();
    }
  }, [attemptId, pathname]);

  const wasInAssessment = useRef(false);
  useEffect(() => {
    if (wasInAssessment.current && !attemptId) leaveAssessmentFullscreen();
    wasInAssessment.current = Boolean(attemptId);
  }, [attemptId]);

  const focusedQuestion = isDsaQuestionPath(pathname);
  const codingWorkspace = pathname === '/student/practice' || pathname.startsWith('/student/practice/')
    || /^\/student\/attempts\/[^/]+\/coding(?:\/|$)/.test(pathname);
  const main = useRef<HTMLElement>(null);
  const canAnimate = useMediaQuery(motionAllowed);
  const links = user ? navFor(user.role) : [];
  const [unread, setUnread] = useState(0);
  const [dark, setDark] = useState(() => {
    const saved = window.localStorage.getItem(themeKey);
    return saved !== 'light';
  });

  useEffect(() => {
    if (user?.role !== 'STUDENT') return;
    let active = true;
    function refresh() {
      unreadAssignments().then((count) => {
        if (active && typeof count === 'number') setUnread(count);
      }).catch(() => {});
    }
    const initial = window.setTimeout(refresh, 300);
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('assignment-read', refresh);
    return () => {
      active = false;
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener('assignment-read', refresh);
    };
  }, [user?.id, user?.role]);

  useLayoutEffect(() => {
    const element = main.current;
    if (!canAnimate || typeof element?.animate !== 'function' || element.contains(document.activeElement)) return;
    const inAttempt = pathname.includes('/attempts/');
    const animation = element.animate(
      [{ opacity: inAttempt ? 0.94 : 0.86, translate: inAttempt ? 'none' : '0 6px' }, { opacity: 1, translate: 'none' }],
      { duration: inAttempt ? 130 : 235, easing: 'cubic-bezier(.2,.75,.25,1)' },
    );
    const restore = () => animation.cancel();
    element.addEventListener('focusin', restore, { once: true });
    return () => {
      element.removeEventListener('focusin', restore);
      animation.cancel();
    };
  }, [canAnimate, pathname]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem(themeKey, next ? 'dark' : 'light');
  }

  function handleSignOut() {
    signOut();
    navigate('/login', { replace: true });
  }

  const themeLabel = dark ? 'Switch to light mode' : 'Switch to dark mode';

  if (focusedQuestion && !attemptId) return (
    <main ref={main} className="app-workspace app-dark min-h-svh bg-[#101113] p-0 text-slate-900">
      <Outlet />
    </main>
  );

  return (
    <div className={`app-workspace grid min-h-screen bg-slate-50 text-slate-900 ${attemptId ? 'grid-cols-1' : 'grid-cols-[3.5rem_minmax(0,1fr)] md:grid-cols-[13rem_minmax(0,1fr)]'} ${dark ? 'app-dark' : ''}`}>
      {!attemptId && <aside className="prep-sidebar sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto border-r border-slate-200 bg-white px-2 py-4 md:px-4">
        <Link to="/" aria-label="PrepPilot home" className="workspace-brand rounded-md">
          <span className="hidden md:block"><Logo className="text-xl" /></span>
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-brand-600 font-bold text-white md:hidden">P</span>
        </Link>
        <div>
          <p className="mb-2 hidden px-2 text-xs font-semibold tracking-wide text-slate-500 uppercase md:block">
            {user?.role.toLowerCase()} workspace
          </p>
          <nav aria-label="Main" className="grid gap-1">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} title={link.label}
                className={({ isActive }) =>
                  `flex min-h-10 items-center justify-center gap-3 rounded-lg px-2 text-sm font-medium md:justify-start ${isActive
                    ? 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-500/30'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`
                }>
                <span aria-hidden="true" className="w-5 text-center text-lg leading-none">{navIcons[link.label] ?? '•'}</span>
                <span className="sr-only md:not-sr-only">{link.label}</span>
                {link.to === '/student/assigned-tests' && unread > 0 && (
                  <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white">
                    {unread}<span className="sr-only"> unread notifications</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>}

      <div className="workspace-main min-w-0">
        {!attemptId && <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <span className="min-w-0 truncate text-sm font-medium">{user?.fullName}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}
                className="relative grid size-9 place-items-center overflow-hidden rounded-full border border-slate-300 bg-slate-50 text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500">
                <span aria-hidden="true" className={`absolute text-lg transition-transform motion-reduce:transition-none ${dark ? 'translate-y-0' : '-translate-y-8'}`}>☀</span>
                <span aria-hidden="true" className={`absolute text-xl transition-transform motion-reduce:transition-none ${dark ? 'translate-y-8' : 'translate-y-0'}`}>☾</span>
              </button>
              {accountMenu ?? <button type="button" onClick={handleSignOut}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-100">
                Log out
              </button>}
            </div>
          </div>
        </header>}
        <main ref={main} className={`mx-auto px-3 sm:px-6 ${codingWorkspace ? 'max-w-[100rem] py-4 sm:py-5' : 'max-w-6xl py-6 sm:py-8'}`}>
          {attemptId && <AssessmentGuard key={attemptId} attemptId={attemptId} />}
          {canShowPage && <Outlet />}
        </main>
      </div>
    </div>
  );
}

