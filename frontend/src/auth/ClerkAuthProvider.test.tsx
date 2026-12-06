import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeUser, seedSession } from '../test/helpers';
import { ClerkAuthProvider } from './ClerkAuthProvider';
import { RequireAuth } from './RequireAuth';

const { loadClerk } = vi.hoisted(() => ({ loadClerk: vi.fn() }));
vi.mock('./clerkBrowser', () => ({ loadClerk }));

const fetchMock = vi.fn();

function renderProtected(role: 'ADMIN' | 'STUDENT') {
  render(
    <MemoryRouter initialEntries={['/protected']}>
      <ClerkAuthProvider publishableKey="pk_test_fixture">
        <Routes>
          <Route element={<RequireAuth roles={[role]} />}>
            <Route path="/protected" element={<h1>Protected content</h1>} />
          </Route>
          <Route path="/forbidden" element={<h1>Access denied</h1>} />
        </Routes>
      </ClerkAuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  const session = { id: 'sess_fixture', getToken: async () => 'clerk-session-token' };
  loadClerk.mockResolvedValue({
    session,
    addListener: (callback: (event: { session: typeof session }) => void) => {
      callback({ session });
      return () => {};
    },
  });
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => jsonResponse(200, makeUser('STUDENT')));
  vi.stubGlobal('fetch', fetchMock);
});

describe('Clerk account initialization', () => {
  it('passes the Clerk token to the backend instead of a stale local token', async () => {
    seedSession('ADMIN');
    renderProtected('STUDENT');
    expect(await screen.findByRole('heading', { name: 'Protected content' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer clerk-session-token' }),
    }));
  });

  it('uses the backend role and rejects access to an incompatible workspace', async () => {
    seedSession('ADMIN');
    renderProtected('ADMIN');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });
});
