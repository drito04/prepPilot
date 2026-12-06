import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fetchMe } from '../api/auth';
import { setAuthTokenProvider } from '../api/client';
import type { User } from '../api/types';
import { AuthContext } from './AuthContext';
import { loadClerk, type ClerkBrowser } from './clerkBrowser';

interface SessionState {
  clerk?: ClerkBrowser;
  user: User | null;
  pending: boolean;
  error?: string;
}

function ClerkAccountMenu({ clerk }: { clerk: ClerkBrowser }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    clerk.mountUserButton(element, { afterSignOutUrl: '/login' });
    return () => clerk.unmountUserButton(element);
  }, [clerk]);
  return <div ref={host} />;
}

export function ClerkAuthProvider({ publishableKey, children }: { publishableKey: string; children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ user: null, pending: true });
  useEffect(() => {
    let active = true;
    let revision = 0;
    let sessionKey: string | null | undefined;
    let unsubscribe: (() => void) | undefined;
    setAuthTokenProvider(async () => {
      const clerk = await loadClerk(publishableKey);
      return await clerk.session?.getToken() ?? null;
    });

    loadClerk(publishableKey).then((clerk) => {
      if (!active) return;
      unsubscribe = clerk.addListener(({ session, user }) => {
        if (session === undefined) return;
        const key = session ? `${session.id}:${user?.updatedAt?.toString() ?? ''}` : null;
        if (key === sessionKey) return;
        const sameSession = session && sessionKey?.split(':')[0] === session.id;
        sessionKey = key;
        const request = ++revision;
        if (!session) {
          setState({ clerk, user: null, pending: false });
          return;
        }
        if (!sameSession) setState({ clerk, user: null, pending: true });
        fetchMe().then(
          (user) => {
            if (active && request === revision) setState({ clerk, user, pending: false });
          },
          (error: Error) => {
            if (active && request === revision) setState({ clerk, user: null, pending: false, error: error.message });
          },
        );
      });
    }).catch((error: Error) => {
      if (active) setState({ user: null, pending: false, error: error.message });
    });

    return () => {
      active = false;
      unsubscribe?.();
      setAuthTokenProvider(null);
    };
  }, [publishableKey]);

  return (
    <AuthContext.Provider value={{
      user: state.user,
      pending: state.pending,
      error: state.error,
      accountMenu: state.clerk?.session ? <ClerkAccountMenu clerk={state.clerk} /> : undefined,
      signIn: () => { throw new Error('This app signs in through Clerk.'); },
      signOut: async () => { await state.clerk?.signOut({ redirectUrl: '/login' }); },
    }}>
      {children}
    </AuthContext.Provider>
  );
}
