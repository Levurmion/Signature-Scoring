import { Effect, Layer, Option } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';
import { CurrentSession, userRoles } from '../../auth';
import { Db } from '../../db';
import { NotFoundError } from '../../lib/errors';
import { userProfileQuery } from '../auth/queries';
import { buildQuestions } from './generate';
import {
  createDataset,
  getDatasetOwner,
  getDatasetQuestions,
  getLatestUserDataset,
  getSignatureIds,
  getSignatureImageUrls,
} from './queries';
import { signatureIdsOf, withImageUrls } from './questions';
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

// --agent
// A dataset that doesn't exist and one that belongs to someone else both answer 404, so a
// participant can't probe which dataset ids exist. Admins may read any dataset.
const DatasetQuestionsLive = HttpApiBuilder.group(Api, 'datasetQuestions', (handlers) =>
  Effect.gen(function* () {
    const { kysely } = yield* Db;

    return handlers.handle('get-dataset-questions', ({ params: { datasetId } }) =>
      Effect.gen(function* () {
        const { user } = yield* Effect.service(CurrentSession);
        const owner = yield* getDatasetOwner(kysely, datasetId);
        const isAdmin = userRoles(user).includes('admin');
        if (Option.isNone(owner) || (!isAdmin && owner.value !== user.id)) {
          return yield* Effect.fail(new NotFoundError({ message: 'Dataset not found' }));
        }

        const questions = yield* getDatasetQuestions(kysely, datasetId);
        const urls = yield* getSignatureImageUrls(kysely, signatureIdsOf(questions));
        return yield* withImageUrls(questions, urls);
      }),
    );
  }),
);

export const DatasetsApiLive = Layer.mergeAll(
  DatasetsLive,
  DatasetsAdminLive,
  DatasetQuestionsLive,
);
