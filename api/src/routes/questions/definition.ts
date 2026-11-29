import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication } from '../../auth';
import { BadRequestErrorSchema, DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import { AnswerQuestionParams, AnswerQuestionRequest, AnswerQuestionResponse } from './schemas';

// --agent
// Question endpoints, all served under `/api/questions`. New endpoints go before
// `.middleware(Authentication)`, since group middleware only covers endpoints already added.
export const questionsApiGroup = HttpApiGroup.make('questions')
  .add(
    HttpApiEndpoint.patch('answer-question', '/:questionId', {
      params: AnswerQuestionParams,
      payload: AnswerQuestionRequest,
      success: AnswerQuestionResponse.pipe(HttpApiSchema.status(200)),
      error: [BadRequestErrorSchema, NotFoundErrorSchema, DbErrorSchema],
    }),
  )
  .middleware(Authentication)
  .prefix('/questions');
