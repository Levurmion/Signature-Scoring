import { Effect, Option } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';
import { CurrentSession } from '../../auth';
import { Db } from '../../db';
import { NotFoundError } from '../../lib/errors';
import { applyAnswer } from './answer';
import { getAnswerableQuestion, saveQuestion } from './queries';

// --agent
// `Db` is read once while the group layer is built, not inside each handler (see `users/api.ts`).
export const QuestionsApiLive = HttpApiBuilder.group(Api, 'questions', (handlers) =>
  Effect.gen(function* () {
    const { kysely } = yield* Db;

    return handlers.handle('answer-question', ({ params: { questionId }, payload }) =>
      Effect.gen(function* () {
        const { user } = yield* Effect.service(CurrentSession);
        const found = yield* getAnswerableQuestion(kysely, questionId, user.id);
        if (Option.isNone(found)) {
          return yield* Effect.fail(new NotFoundError({ message: 'Question not found' }));
        }
        const answered = yield* applyAnswer(questionId, found.value.question, payload);
        return yield* saveQuestion(kysely, questionId, answered);
      }),
    );
  }),
);
