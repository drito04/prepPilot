import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { loadClerk } from '../auth/clerkBrowser';
import { destinationFor, loginReturnPath } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import { Alert } from '../components/Alert';
import { Loading } from '../components/Loading';
import { Logo } from '../components/Logo';
import { SessionStatus } from '../components/SessionStatus';

interface Props {
  publishableKey: string;
  register?: boolean;
}

const appearance = {
  variables: {
    colorBackground: '#111c2b',
    colorForeground: '#f2f7ff',
    colorMutedForeground: '#a9bbcf',
    colorInput: '#0a1422',
    colorInputForeground: '#f2f7ff',
    colorBorder: '#2b3b4e',
    colorNeutral: '#c1ccdd',
    colorPrimary: '#72e8f7',
    colorPrimaryForeground: '#0b111b',
    colorRing: '#72e8f7',
    borderRadius: '0.65rem',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  elements: {
    rootBox: 'prep-clerk-root',
    cardBox: 'prep-clerk-card',
  },
};

function ClerkWidget({ publishableKey, register, query }: Props & { query: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    let unmount: (() => void) | undefined;
    const element = host.current;
    if (!element) return;
    loadClerk(publishableKey).then((clerk) => {
      if (!active || clerk.session) return;
      const options = {
        routing: 'hash' as const,
        signInUrl: '/login' + query,
        signUpUrl: '/register' + query,
        forceRedirectUrl: '/login' + query,
        appearance,
      };
      if (register) {
        clerk.mountSignUp(element, options);
        unmount = () => clerk.unmountSignUp(element);
      } else {
        clerk.mountSignIn(element, options);
        unmount = () => clerk.unmountSignIn(element);
      }
      setLoading(false);
    }).catch((failure: Error) => {
      if (active) { setError(failure.message); setLoading(false); }
    });
    return () => { active = false; unmount?.(); };
  }, [publishableKey, query, register]);

  return (
    <main className="app-workspace app-dark prep-clerk-screen">
      <div className="prep-clerk-content">
        <Link to="/" className="workspace-brand prep-clerk-brand" aria-label="Back to PrepPilot home">
          <Logo className="text-3xl" />
        </Link>
        {loading && <Loading label="Loading form…" />}
        {error && <Alert variant="error">{error}</Alert>}
        <div ref={host} className="prep-clerk-host" />
      </div>
    </main>
  );
}

export function ClerkAuthPage({ publishableKey, register }: Props) {
  const { user, pending, error } = useAuth();
  const location = useLocation();
  const requested = new URLSearchParams(location.search).get('next') ?? location.state?.from;
  const next = loginReturnPath(requested);
  const query = next ? '?' + new URLSearchParams({ next }).toString() : '';

  if (pending || error) return <SessionStatus />;
  if (user) return <Navigate to={destinationFor(user.role, next)} replace />;
  return <ClerkWidget publishableKey={publishableKey} register={register} query={query} />;
}
