import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { PageTitle } from './PageTitle';

interface RoleHomeProps {
  title: string;
  description: string;
  children?: ReactNode;
}

export function RoleHome({ title, description, children }: RoleHomeProps) {
  const { user } = useAuth();

  return (
    <section className="space-y-7">
      <div className="rounded-2xl border border-slate-200 bg-white bg-linear-to-br from-brand-50 to-transparent p-5 sm:p-8">
        {user && <p className="mb-3 text-sm font-semibold text-brand-700">Welcome, {user.fullName}</p>}
        <PageTitle title={title} description={description} />
      </div>
      {children && <div className="prep-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>}
    </section>
  );
}

interface DashboardCardProps {
  to: string;
  title: string;
  icon: string;
  description: string;
  status?: string;
}

export function DashboardCard({ to, title, icon, description, status }: DashboardCardProps) {
  const titleId = useId();
  return (
    <Link to={to} aria-labelledby={titleId} className="prep-lift flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 hover:border-brand-500">
      <span aria-hidden="true" className="mb-1 grid size-10 place-items-center rounded-lg border border-slate-200 bg-brand-50 font-mono text-brand-700">{icon}</span>
      <span className="flex items-start justify-between gap-2 font-semibold"><span id={titleId}>{title}</span><span aria-hidden="true" className="text-brand-700">↗</span></span>
      <span className="text-sm leading-relaxed text-slate-600">{description}</span>
      {status && <span role="status" className="mt-auto pt-1 text-xs font-medium text-brand-700">{status}</span>}
    </Link>
  );
}
