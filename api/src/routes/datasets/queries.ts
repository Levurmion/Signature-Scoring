import { Effect, Option } from 'effect';

import type { KyselyDb } from '../../db';
import { DbError, toDbError } from '../../lib/errors';
import { decodeQuestion, type Question } from './schemas';

/** The user's most recently generated dataset (highest id), if they have one. */
export const getLatestUserDataset = (db: KyselyDb, userId: string) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('user_datasets')
        .select(['id', 'created_at'])
        .where('user_id', '=', userId)
        .orderBy('id', 'desc')
        .limit(1)
        .executeTakeFirst(),
    catch: toDbError,
  }).pipe(Effect.map(Option.fromNullishOr));

/** A dataset's questions in presentation order (insert order, see `createDataset`). */
export const getDatasetQuestions = (db: KyselyDb, datasetId: number) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('dataset_questions')
        .select(['id', 'question', 'updated_at'])
        .where('dataset_id', '=', datasetId)
        .orderBy('id', 'asc')
        .execute(),
    catch: toDbError,
  }).pipe(
    Effect.flatMap((rows) =>
      Effect.forEach(rows, (row) =>
        decodeQuestion(row.question).pipe(
          Effect.mapError(() => new DbError({ message: 'Stored dataset question is invalid' })),
          Effect.map((question) => ({ id: row.id, question, updatedAt: row.updated_at })),
        ),
      ),
    ),
  );

export const getSignatureIds = (db: KyselyDb) =>
  Effect.tryPromise({
    try: () => db.selectFrom('signatures').select('id').execute(),
    catch: toDbError,
  }).pipe(Effect.map((rows) => rows.map((row) => row.id)));

/**
 * --agent
 * The dataset row and all its questions are written in one transaction, so a failure never leaves
 * a dataset without questions. Questions go in with a single multi-row insert in the order given,
 * so their serial ids, which `getDatasetQuestions` sorts by, keep that (already shuffled) order.
 * Each question is sent as JSON text, which Postgres parses into the `jsonb` column.
 */
export const createDataset = (db: KyselyDb, userId: string, questions: ReadonlyArray<Question>) =>
  Effect.tryPromise({
    try: () =>
      db.transaction().execute(async (trx) => {
        const { id: datasetId } = await trx
          .insertInto('user_datasets')
          .values({ user_id: userId })
          .returning('id')
          .executeTakeFirstOrThrow();
        if (questions.length > 0) {
          await trx
            .insertInto('dataset_questions')
            .values(
              questions.map((question) => ({
                dataset_id: datasetId,
                question: JSON.stringify(question),
              })),
            )
            .execute();
        }
        return datasetId;
      }),
    catch: toDbError,
  });

/** Who a dataset belongs to, if it exists. */
export const getDatasetOwner = (db: KyselyDb, datasetId: number) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('user_datasets')
        .select('user_id')
        .where('id', '=', datasetId)
        .executeTakeFirst(),
    catch: toDbError,
  }).pipe(Effect.map((row) => Option.map(Option.fromNullishOr(row), ({ user_id }) => user_id)));

/** `image_url` for each of the given signature ids (unknown ids are simply absent). */
export const getSignatureImageUrls = (db: KyselyDb, ids: ReadonlyArray<string>) =>
  ids.length === 0
    ? Effect.succeed(new Map<string, string>())
    : Effect.tryPromise({
        try: () =>
          db.selectFrom('signatures').select(['id', 'image_url']).where('id', 'in', ids).execute(),
        catch: toDbError,
      }).pipe(Effect.map((rows) => new Map(rows.map((row) => [row.id, row.image_url]))));
