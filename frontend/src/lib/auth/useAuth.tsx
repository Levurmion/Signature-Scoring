import { useQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { createContext, useContext, useEffect } from 'react';

import type { components } from '@/lib/api/schema';
import { panic } from '@/lib/assert';

import { sessionQueryOptions } from './session';

type Session = components['schemas']['SessionResponse'];
export type Role = Session['roles'][number];

export type AuthState =
  | { readonly kind: 'Checking' }
  | { readonly kind: 'SignedIn'; readonly email: string; readonly roles: ReadonlyArray<Role> }
  | { readonly kind: 'SignedOut' };

/**
 * --agent
 * `isError` wins over `data`: when a refetch fails (401 after sign-out or an expired session),
 * React Query keeps the last successful `data`, which would otherwise keep showing the old user.
 */
export const authState = (query: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly data: Session | undefined;
}): AuthState =>
  query.isPending
    ? { kind: 'Checking' }
    : query.isError || query.data === undefined
      ? { kind: 'SignedOut' }
      : { kind: 'SignedIn', email: query.data.email, roles: query.data.roles };

/**
 * --human
 * For choosing what UI to show only. The API enforces roles itself (`RequireAdmin`), so hiding a
 * control here is never what protects the action behind it.
 */
export const hasRole = (state: AuthState, role: Role): boolean =>
  state.kind === 'SignedIn' && state.roles.includes(role);

/**
 * --agent
 * Pages a signed-out visitor may stay on. Everything else sends them back to the start page when
 * the session ends (sign-out, or cookies expiring).
 */
const isPublicLocation = (pathname: string, search: Record<string, unknown>): boolean =>
  pathname === '/' || (pathname.startsWith('/sign-up') && search['provider'] === 'email');

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const session = useQuery(sessionQueryOptions);
  const state = authState(session);
  // --agent
  // `state` is a fresh object every render; redirect only when the signed-in status changes.
  const status = state.kind;

  useEffect(() => {
    const { pathname, search } = router.state.location;
    if (status === 'SignedIn' && pathname === '/') {
      void router.navigate({ to: '/auth-redirect' });
    }
    if (status === 'SignedOut' && !isPublicLocation(pathname, search)) {
      void router.navigate({ to: '/' });
    }
  }, [status, router]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthState =>
  useContext(AuthContext) ?? panic('useAuth must be used within an AuthProvider');
