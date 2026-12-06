import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { navFor } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import { Logo } from './Logo';

const themeKey = 'preppilot-theme';
const navIcons: Record<string, string> = {
  Dashboard: '▦',
  'Coding practice': '⌘',
  Profile: '♙',
  Aptitude: '✓',
  Assessments: '▤',
};

export function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const links = user ? navFor(user.role) : [];
  const [dark, setDark] = useState(() => {
    const saved = window.localStorage.getItem(themeKey);
    return saved ? saved === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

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

  return (
    <div className={`grid min-h-screen grid-cols-[3.5rem_minmax(0,1fr)] bg-slate-50 text-slate-900 md:grid-cols-[13rem_minmax(0,1fr)] ${dark ? 'app-dark' : ''}`}>
      <aside className="sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto border-r border-slate-200 bg-white px-2 py-4 md:px-4">
        <div className="hidden md:block"><Logo className="text-xl" /></div>
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-brand-600 font-bold text-white md:hidden">P</span>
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
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <span className="min-w-0 truncate text-sm font-medium">{user?.fullName}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}
                className="relative grid size-9 place-items-center overflow-hidden rounded-full border border-slate-300 bg-slate-50 text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500">
                <span aria-hidden="true" className={`absolute text-lg transition-transform motion-reduce:transition-none ${dark ? 'translate-y-0' : '-translate-y-8'}`}>☀</span>
                <span aria-hidden="true" className={`absolute text-xl transition-transform motion-reduce:transition-none ${dark ? 'translate-y-8' : 'translate-y-0'}`}>☾</span>
              </button>
              <button type="button" onClick={handleSignOut}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm hover:bg-slate-100">
                Log out
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

