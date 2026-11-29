import { Effect } from 'effect';

import type { KyselyDb } from '../../db';
import { DbError, toDbError } from '../../lib/errors';
import { decodeQuestion } from './schemas';

/**
 *   datasetId: Schema.String,
  total: Schema.Number,
  completed: Schema.Number,
  createdAt: Schema.Date,
  lastCompletedQuestionId: Schema.NullOr(Schema.String),
 */

export const getUserDatasets = (db: KyselyDb, userId: string) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('user_datasets')
        .where('user_id', '=', userId)
        .innerJoin('dataset_questions', 'dataset_id', 'dataset_questions.dataset_id')
        .select((sel) => [
          sel.ref('user_datasets.id').as('dataset_id'),
          sel.ref('user_datasets.created_at').as('created_at'),
          sel.ref('dataset_questions.id').as('question_id'),
          sel.ref('dataset_questions.question').as('question'),
          sel.ref('dataset_questions.updated_at').as('updated_at'),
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
