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
        // --agent
        // The latest dataset (highest id, i.e. most recently generated) with its question counts.
        // A question counts as completed once its `rating` (Rating) or `choice` (Pair) is set,
        // the same rule `GET /api/datasets` applies. Left join so users without a dataset stay.
        .leftJoinLateral(
          (eb) =>
            eb
              .selectFrom('user_datasets')
              .leftJoin('dataset_questions', 'dataset_questions.dataset_id', 'user_datasets.id')
              .whereRef('user_datasets.user_id', '=', 'auth.users.id')
              .groupBy('user_datasets.id')
              .orderBy('user_datasets.id', 'desc')
              .limit(1)
              .select([
                'user_datasets.id as dataset_id',
                sql<number>`count(dataset_questions.id)::int`.as('total'),
                sql<number>`(count(dataset_questions.id) filter (where dataset_questions.question ->> 'rating' is not null or dataset_questions.question ->> 'choice' is not null))::int`.as(
                  'completed',
                ),
              ])
              .as('latest'),
          (join) => join.onTrue(),
        )
        .select([
          'latest.dataset_id',
          'latest.total',
          'latest.completed',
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
    Effect.flatMap((rows) =>
      Effect.forEach(rows, ({ dataset_id, total, completed, ...user }) =>
        decodeUsers({
          ...user,
          progress:
            dataset_id === null
              ? null
              : { datasetId: dataset_id, total: total ?? 0, completed: completed ?? 0 },
        }),
      ),
    ),
    Effect.mapError((error) => (error._tag === 'DbError' ? error : toDbError(error))),
  );
