import { Effect, Layer, Option } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';
import { CurrentSession } from '../../auth';
import { Db } from '../../db';
import { NotFoundError } from '../../lib/errors';
import { userProfileQuery } from '../auth/queries';
import { buildQuestions } from './generate';
import {
  createDataset,
  getDatasetQuestions,
  getLatestUserDataset,
  getSignatureIds,
} from './queries';
import { QuestionSchema } from './schemas';

const DatasetsLive = HttpApiBuilder.group(Api, 'datasets', (handlers) =>
  Effect.gen(function* () {
    const { kysely } = yield* Db;

    return handlers.handle('get-dataset', () =>
      Effect.gen(function* () {
        const { user } = yield* Effect.service(CurrentSession);
        const latest = yield* getLatestUserDataset(kysely, user.id);
        if (Option.isNone(latest)) {
          return yield* Effect.fail(
            new NotFoundError({ message: 'No dataset has been generated' }),
          );
        }
        const { id: datasetId, created_at } = latest.value;

        const questions = yield* getDatasetQuestions(kysely, datasetId);
        const completedQuestions = questions.filter(({ question }) =>
          QuestionSchema.match(question, {
            Rating: (r) => r.rating !== null && r.rating !== undefined,
            Pair: (p) => p.choice !== null && p.choice !== undefined,
          }),
        );

        return {
          datasetId,
          createdAt: created_at ?? new Date(0),
          total: questions.length,
          completed: completedQuestions.length,
          lastCompletedQuestionId: completedQuestions.at(-1)?.id ?? null,
        };
      }),
    );
  }),
);

const DatasetsAdminLive = HttpApiBuilder.group(Api, 'datasetsAdmin', (handlers) =>
  Effect.gen(function* () {
    const { kysely } = yield* Db;

    return handlers.handle(
      'generate-dataset',
      ({ payload: { userId, signaturesCount, pairsCount } }) =>
        Effect.gen(function* () {
          const profile = yield* userProfileQuery(kysely, userId);
          if (Option.isNone(profile)) {
            return yield* Effect.fail(new NotFoundError({ message: 'User profile not found' }));
          }

          const signatureIds = yield* getSignatureIds(kysely);
          const questions = yield* buildQuestions({ signatureIds, signaturesCount, pairsCount });
          const datasetId = yield* createDataset(kysely, userId, questions);

          return {
            datasetId,
            total: questions.length,
            ratingCount: signaturesCount,
            pairCount: pairsCount,
          };
        }),
    );
  }),
);

export const DatasetsApiLive = Layer.mergeAll(DatasetsLive, DatasetsAdminLive);
