import type { User } from '@supabase/supabase-js';
import { Array as Arr, Effect, Layer, Option, Schema } from 'effect';
import { HttpApiMiddleware } from 'effect/http-api';

import { ForbiddenError, ForbiddenErrorSchema } from '../lib/errors';
import { CurrentSession } from './authentication';

export const Role = Schema.Literals(['admin']);
export type Role = typeof Role.Type;

const isRole = Schema.is(Role);
const AppMetadataRoles = Schema.Struct({ roles: Schema.Array(Schema.String) });

/**
 * --agent
 * Roles live in Supabase `app_metadata.roles`, which only the service-role key can write; never
 * `user_metadata`, which users can edit themselves. Unknown or malformed values grant nothing.
 */
export const userRoles = (user: User): ReadonlyArray<Role> =>
  Option.match(Schema.decodeUnknownOption(AppMetadataRoles)(user.app_metadata), {
    onNone: () => [],
    onSome: ({ roles }) => Arr.dedupe(roles.filter(isRole)),
  });

/**
 * --human
 * Restricts endpoints to admins. It reads the user `Authentication` provides, so on an endpoint
 * `Authentication` must be attached after this middleware (the last one attached runs first);
 * the wrong order fails to typecheck because `CurrentSession` is left unprovided.
 */
export class RequireAdmin extends HttpApiMiddleware.Service<
  RequireAdmin,
  { requires: CurrentSession }
>()('RequireAdmin', {
  error: ForbiddenErrorSchema,
}) {}

export const RequireAdminLive = Layer.succeed(
  RequireAdmin,
  RequireAdmin.of((httpEffect) =>
    Effect.gen(function* () {
      const { user } = yield* Effect.service(CurrentSession);
      return yield* userRoles(user).includes('admin')
        ? httpEffect
        : Effect.fail(new ForbiddenError({ message: 'Admin role required' }));
    }),
  ),
);
