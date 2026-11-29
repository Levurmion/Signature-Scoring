import { Effect } from 'effect';

import { DbError } from '../../lib/errors';
import type { DatasetQuestionResponse, Question } from './schemas';

/** Every signature id the questions refer to, without repeats. */
export const signatureIdsOf = (questions: ReadonlyArray<{ readonly question: Question }>) => [
  ...new Set(
    questions.flatMap(({ question }) =>
      question._tag === 'Rating'
        ? [question.signature_id]
        : [question.signature_a_id, question.signature_b_id],
    ),
  ),
];

/**
 * --agent
 * Attaches each signature's `image_url`, keeping the questions' order. A question that refers to
 * a signature with no row is inconsistent stored data, so it fails as a `DbError`.
 */
export const withImageUrls = (
  questions: ReadonlyArray<{ readonly id: number; readonly question: Question }>,
  urls: ReadonlyMap<string, string>,
): Effect.Effect<Array<DatasetQuestionResponse>, DbError> => {
  const url = (signatureId: string) => {
    const found = urls.get(signatureId);
    return found === undefined
      ? Effect.fail(new DbError({ message: 'Signature for dataset question not found' }))
      : Effect.succeed(found);
  };
  return Effect.forEach(
    questions,
    ({ id, question }): Effect.Effect<DatasetQuestionResponse, DbError> =>
      question._tag === 'Rating'
        ? Effect.map(url(question.signature_id), (image_url) => ({
            id,
            question: { ...question, image_url },
          }))
        : Effect.map(
            Effect.all([url(question.signature_a_id), url(question.signature_b_id)]),
            ([image_a_url, image_b_url]) => ({
              id,
              question: { ...question, image_a_url, image_b_url },
            }),
          ),
  );
};
