import { Link } from 'react-router';

export function ForbiddenPage() {
  return (
    <div className="app-workspace app-dark workspace-screen flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-center text-slate-900">
      <h1 className="prep-enter text-2xl font-semibold">You do not have access to that page</h1>
      <Link to="/" className="text-brand-600 hover:text-accent-600 hover:underline">
        Go to your home page
      </Link>
    </div>
  );
}
