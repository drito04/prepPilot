import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '../api/types';
import { SessionStatus } from '../components/SessionStatus';
import { useAuth } from './useAuth';

/** Layout route: lets the request through only for a signed-in user, optionally with a given role. */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, pending, error } = useAuth();
  const location = useLocation();

  if (pending || error) return <SessionStatus />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />;
  }
  return <Outlet />;
}
