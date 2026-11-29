import { Schema } from 'effect';

import { ChoiceValue, QuestionSchema, RatingValue } from '../datasets/schemas';

// --agent
// Tagged like the stored question, so the frontend's types only let it send a `Rating` answer to a
// rating question and a `Pair` answer to a pair question. The values can't be null: an answer
// always carries one.
export const AnswerQuestionRequest = Schema.Union([
  Schema.TaggedStruct('Rating', { rating: RatingValue }),
  Schema.TaggedStruct('Pair', { choice: ChoiceValue }),
]).pipe(Schema.toTaggedUnion('_tag'));

export type AnswerQuestionRequest = typeof AnswerQuestionRequest.Type;

export const AnswerQuestionParams = Schema.Struct({
  questionId: Schema.FiniteFromString.check(Schema.isInt()),
});

export const AnswerQuestionResponse = Schema.Struct({
  id: Schema.Int,
  question: QuestionSchema,
});

export type AnswerQuestionResponse = typeof AnswerQuestionResponse.Type;
