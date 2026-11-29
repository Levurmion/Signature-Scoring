import type { SupabaseClient, User } from '@supabase/supabase-js';
import { Effect, Layer, Redacted, Schema } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { HttpApi, HttpApiBuilder, HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { afterAll, describe, expect, it } from 'vitest';

import { Supabase } from '../supabase';
import { fakeAuthServer, sessionCookie } from '../supabase/testing';
import { Authentication, AuthenticationLive } from './authentication';
import { RequireAdmin, RequireAdminLive, userRoles } from './require-admin';

const TestApi = HttpApi.make('test').add(
  HttpApiGroup.make('admin')
    .add(
      HttpApiEndpoint.get('secret', '/secret', {
        success: Schema.Struct({ ok: Schema.Boolean }),
      }),
    )
    .middleware(RequireAdmin)
    .middleware(Authentication),
);

const AdminLive = HttpApiBuilder.group(TestApi, 'admin', (handlers) =>
  handlers.handle('secret', () => Effect.succeed({ ok: true })),
);

const authServer = fakeAuthServer();

const { handler, dispose } = HttpRouter.toWebHandler(
  HttpApiBuilder.layer(TestApi).pipe(
    Layer.provide(AdminLive),
    Layer.provide(AuthenticationLive),
    Layer.provide(RequireAdminLive),
    Layer.provide(
      Layer.succeed(Supabase, {
        client: {} as SupabaseClient,
        url: authServer.url,
        anonKey: Redacted.make('anon'),
        fetch: authServer.fetch,
      }),
    ),
    Layer.provide(HttpServer.layerServices),
  ),
);

afterAll(() => dispose());

const get = (accessToken?: string) =>
  handler(
    new Request('http://localhost/secret', {
      headers: accessToken === undefined ? {} : { cookie: sessionCookie({ accessToken }) },
    }),
  );

describe('RequireAdmin middleware', () => {
  it('still answers 401 when there is no session', async () => {
    expect((await get()).status).toBe(401);
  });

  it('answers 403 for a signed-in user without the admin role', async () => {
    const res = await get(authServer.validAccessToken);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ _tag: 'ForbiddenError' });
  });

  it('lets an admin through', async () => {
    const res = await get(authServer.adminAccessToken);
    expect(res.status).toBe(200);
    expect(await res.json()).toStrictEqual({ ok: true });
  });
});

const withMetadata = (app_metadata: User['app_metadata']): User => ({
  id: 'user-1',
  aud: 'authenticated',
  created_at: '',
  app_metadata,
  user_metadata: {},
});

describe('userRoles', () => {
  it('keeps known roles and drops unknown or duplicate ones', () => {
    expect(userRoles(withMetadata({ roles: ['admin', 'superuser', 'admin'] }))).toStrictEqual([
      'admin',
    ]);
  });

  it('grants nothing when roles are missing or malformed', () => {
    expect(userRoles(withMetadata({ provider: 'google' }))).toStrictEqual([]);
    expect(userRoles(withMetadata({ roles: 'admin' }))).toStrictEqual([]);
  });
});
