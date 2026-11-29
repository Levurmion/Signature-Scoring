import { Effect } from 'effect';

import type { KyselyDb } from '../../db';
import { DbError, toDbError } from '../../lib/errors';
import { decodeQuestion, type Question } from './schemas';

export const getUserDatasets = (db: KyselyDb, userId: string) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('user_datasets')
        .innerJoin('dataset_questions', 'user_datasets.id', 'dataset_questions.dataset_id')
        .where('user_datasets.user_id', '=', userId)
        .select((sel) => [
          sel.ref('user_datasets.id').as('dataset_id'),
          sel.ref('user_datasets.created_at').as('created_at'),
          sel.ref('dataset_questions.id').as('question_id'),
          sel.ref('dataset_questions.question').as('question'),
        ])
        .orderBy('dataset_id', 'asc')
        .orderBy('question_id', 'asc')
        .execute(),
    catch: (error) => toDbError(error),
  }).pipe(
    Effect.flatMap((result) =>
      Effect.forEach(result, (record) =>
        decodeQuestion(record.question).pipe(
          Effect.mapError(() => new DbError({ message: 'Stored dataset question is invalid' })),
          Effect.map((question) => ({
            ...record,
            question,
          })),
        ),
      ),
    ),
  );

export type GetUserDatasetsResult = Effect.Success<ReturnType<typeof getUserDatasets>>;

export const getSignatureIds = (db: KyselyDb) =>
  Effect.tryPromise({
    try: () => db.selectFrom('signatures').select('id').execute(),
    catch: toDbError,
  }).pipe(Effect.map((rows) => rows.map((row) => row.id)));

/**
 * --agent
 * The dataset row and all its questions are written in one transaction, so a failure never leaves
 * a dataset without questions. Questions go in with a single multi-row insert in the order given,
 * so their serial ids, which `getUserDatasets` sorts by, keep that (already shuffled) order.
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
