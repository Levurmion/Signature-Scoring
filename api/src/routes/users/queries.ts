import { Effect } from 'effect';
import { sql } from 'kysely';

import type { KyselyDb } from '../../db';
import { toDbError } from '../../lib/errors';
import { decodeUsers } from './schemas';

export const getUsers = (kysely: KyselyDb) =>
  Effect.tryPromise({
    try: () =>
      kysely
        .selectFrom('auth.users')
        .innerJoin('user_profile', 'auth.users.id', 'user_profile.user_id')
        .select([
          'auth.users.id',
          'user_profile.name',
          'user_profile.age',
          'user_profile.education',
          'user_profile.first_language',
          'user_profile.fluency',
        ])
        // --agent
        // Admins are not participants, so they are left out. Roles live in `app_metadata.roles`
        // (see `userRoles` in `auth/require-admin.ts`); a missing or malformed value is not admin.
        .where(
          sql<boolean>`not (coalesce(auth.users.raw_app_meta_data -> 'roles', '[]'::jsonb) @> '["admin"]'::jsonb)`,
        )
        .orderBy('user_profile.name', 'asc')
        .execute(),
    catch: toDbError,
  }).pipe(
    Effect.flatMap((rows) => Effect.forEach(rows, (row) => decodeUsers(row))),
    Effect.mapError((error) => (error._tag === 'DbError' ? error : toDbError(error))),
  );
