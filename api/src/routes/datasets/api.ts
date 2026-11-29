import { Effect, Layer } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';
import { CurrentSession } from '../../auth';
import { Db } from '../../db';
import { DbError, NotFoundError } from '../../lib/errors';
import { getUserDatasets, type GetUserDatasetsResult } from './queries';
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
  handlers.handle('generate-dataset', () => Effect.void),
);

export const DatasetsApiLive = Layer.mergeAll(DatasetsLive, DatasetsAdminLive);
