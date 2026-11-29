import { describe, expect, it } from 'vitest';

import { authState, hasRole } from './useAuth';

const email = 'dr.hess@example.com';
const roles = ['admin'] as const;

describe('authState', () => {
  it('is checking while the session request is in flight', () => {
    expect(authState({ isPending: true, isError: false, data: undefined })).toEqual({
      kind: 'Checking',
    });
  });

  it('is signedOut when the API reports no session', () => {
    expect(authState({ isPending: false, isError: true, data: undefined })).toEqual({
      kind: 'SignedOut',
    });
  });

  it('is signedIn with the email and roles the API reports', () => {
    expect(
      authState({ isPending: false, isError: false, data: { email, roles: [...roles] } }),
    ).toEqual({
      kind: 'SignedIn',
      email,
      roles,
    });
  });

  it('is signedOut once a refetch fails, even though the last session data is kept', () => {
    expect(authState({ isPending: false, isError: true, data: { email, roles: [] } })).toEqual({
      kind: 'SignedOut',
    });
  });
});

describe('hasRole', () => {
  it('is true only for a signed-in user holding the role', () => {
    expect(hasRole({ kind: 'SignedIn', email, roles }, 'admin')).toBe(true);
    expect(hasRole({ kind: 'SignedIn', email, roles: [] }, 'admin')).toBe(false);
    expect(hasRole({ kind: 'Checking' }, 'admin')).toBe(false);
    expect(hasRole({ kind: 'SignedOut' }, 'admin')).toBe(false);
  });
});
