import { Effect, Layer, Option } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';
import { CurrentSession } from '../../auth';
import { Db } from '../../db';
import { DbError, NotFoundError } from '../../lib/errors';
import { userProfileQuery } from '../auth/queries';
import { buildQuestions } from './generate';
import {
  createDataset,
  getSignatureIds,
  getUserDatasets,
  type GetUserDatasetsResult,
} from './queries';
import { QuestionSchema, type GetDatasetsResponse } from './schemas';

const DatasetsLive = HttpApiBuilder.group(Api, 'datasets', (handlers) =>
  Effect.gen(function* () {
    const { kysely } = yield* Db;

    return handlers
      .handle('get-datasets', () =>
        Effect.gen(function* () {
          const { user } = yield* Effect.service(CurrentSession);
          const datasets = yield* getUserDatasets(kysely, user.id);
          const datasetQuestions = new Map<number, GetUserDatasetsResult>();

          for (const dataset of datasets) {
            if (!datasetQuestions.has(dataset.dataset_id)) {
              datasetQuestions.set(dataset.dataset_id, []);
            }
            datasetQuestions.get(dataset.dataset_id)?.push(dataset);
          }

          const datasetIds = Array.from(datasetQuestions.keys());
          const dataset: GetDatasetsResponse = yield* Effect.forEach(datasetIds, (datasetId) =>
            Effect.gen(function* () {
              const questions = datasetQuestions.get(datasetId);
              const firstQuestion = questions?.[0];
              if (questions === undefined || firstQuestion === undefined) {
                return yield* Effect.fail(new DbError({ message: 'Dataset not found' }));
              }
              const createdAt = firstQuestion.created_at ?? new Date(0);
              const total = questions.length;
              const completedQuestions = questions.filter((q) =>
                QuestionSchema.match(q.question, {
                  Rating: (r) => r.rating !== null && r.rating !== undefined,
                  Pair: (p) => p.choice !== null && p.choice !== undefined,
                }),
              );
              return {
                datasetId,
                createdAt,
                total,
                completed: completedQuestions.length,
                lastCompletedQuestionId: completedQuestions.at(-1)?.question_id ?? null,
              };
            }),
          );

          return dataset;
        }),
      )
      .handle('get-dataset-by-id', () =>
        Effect.fail(new NotFoundError({ message: 'Dataset not found' })),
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
