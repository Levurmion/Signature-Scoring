import { Effect, Option } from 'effect';
import { sql } from 'kysely';

import type { KyselyDb } from '../../db';
import { DbError, toDbError } from '../../lib/errors';
import { decodeQuestion, type Question } from '../datasets/schemas';

const invalidQuestion = () => new DbError({ message: 'Stored dataset question is invalid' });

/**
 * --agent
 * The question, but only if it is in `userId`'s latest dataset (the one `GET /api/dataset`
 * returns). A missing question and one in an older or someone else's dataset both come back as
 * `None`, which the handler answers with 404.
 */
export const getAnswerableQuestion = (db: KyselyDb, questionId: number, userId: string) =>
  Effect.tryPromise({
    try: () =>
      db
        .selectFrom('dataset_questions')
        .innerJoin('user_datasets', 'user_datasets.id', 'dataset_questions.dataset_id')
        .select(['dataset_questions.id', 'dataset_questions.question'])
        .where('dataset_questions.id', '=', questionId)
        .where('user_datasets.user_id', '=', userId)
        .where('user_datasets.id', '=', (eb) =>
          eb
            .selectFrom('user_datasets as latest')
            .select((s) => s.fn.max('latest.id').as('id'))
            .where('latest.user_id', '=', userId),
        )
        .executeTakeFirst(),
    catch: toDbError,
  }).pipe(
    Effect.flatMap((row) =>
      row === undefined
        ? Effect.succeed(Option.none())
        : decodeQuestion(row.question).pipe(
            Effect.mapError(invalidQuestion),
            Effect.map((question) => Option.some({ id: row.id, question })),
          ),
    ),
  );

/** Stores the (answered) question and returns it as saved. */
export const saveQuestion = (db: KyselyDb, questionId: number, question: Question) =>
  Effect.tryPromise({
    try: () =>
      db
        .updateTable('dataset_questions')
        .set({ question: JSON.stringify(question), updated_at: sql`now()` })
        .where('id', '=', questionId)
        .returning(['id', 'question'])
        .executeTakeFirstOrThrow(),
    catch: toDbError,
  }).pipe(
    Effect.flatMap((row) =>
      decodeQuestion(row.question).pipe(
        Effect.mapError(invalidQuestion),
        Effect.map((saved) => ({ id: row.id, question: saved })),
      ),
    ),
  );
