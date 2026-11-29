import { Effect } from 'effect';

import { BadRequestError } from '../../lib/errors';
import type { Question } from '../datasets/schemas';
import type { AnswerQuestionRequest } from './schemas';

/**
 * --agent
 * Puts `answer` onto the stored `question`, replacing any earlier answer and keeping its signature
 * ids. Fails when the answer is for the other kind of question.
 */
export const applyAnswer = (
  questionId: number,
  question: Question,
  answer: AnswerQuestionRequest,
): Effect.Effect<Question, BadRequestError> => {
  if (question._tag === 'Rating' && answer._tag === 'Rating') {
    return Effect.succeed({ ...question, rating: answer.rating });
  }
  if (question._tag === 'Pair' && answer._tag === 'Pair') {
    return Effect.succeed({ ...question, choice: answer.choice });
  }
  return Effect.fail(
    new BadRequestError({
      message: `Question ${questionId} is a ${question._tag} question; a ${answer._tag} answer was submitted`,
    }),
  );
};
