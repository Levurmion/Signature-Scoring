import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication, RequireAdmin } from '../../auth';
import { BadRequestErrorSchema, DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import {
  DatasetQuestionsParams,
  GenerateDatasetRequest,
  GenerateDatasetResponse,
  GetDatasetQuestionsResponse,
  GetDatasetResponse,
} from './schemas';

// --agent
// `GET /api/dataset` is the signed-in user's latest dataset (their current questionnaire). Routes
// that address a dataset by id live under `/datasets`.
export const datasetsApiGroup = HttpApiGroup.make('datasets')
  .add(
    HttpApiEndpoint.get('get-dataset', '/', {
      success: GetDatasetResponse.pipe(HttpApiSchema.status(200)),
      error: [NotFoundErrorSchema, DbErrorSchema],
    }),
  )
  .middleware(Authentication)
  .prefix('/dataset');

export const datasetsAdminApiGroup = HttpApiGroup.make('datasetsAdmin')
  .add(
    HttpApiEndpoint.post('generate-dataset', '/generate', {
      payload: GenerateDatasetRequest,
      success: GenerateDatasetResponse.pipe(HttpApiSchema.status(201)),
      error: [BadRequestErrorSchema, NotFoundErrorSchema, DbErrorSchema],
    }),
  )
  .middleware(RequireAdmin)
  .middleware(Authentication)
  .prefix('/datasets');

// --agent
// Its own group because `datasetsAdmin` (same `/datasets` prefix) requires the admin role, while
// participants may read their own datasets here. The handler enforces ownership: admins can read
// any dataset, everyone else only theirs, and anything else is a 404.
export const datasetQuestionsApiGroup = HttpApiGroup.make('datasetQuestions')
  .add(
    HttpApiEndpoint.get('get-dataset-questions', '/:datasetId/questions', {
      params: DatasetQuestionsParams,
      success: GetDatasetQuestionsResponse.pipe(HttpApiSchema.status(200)),
      error: [NotFoundErrorSchema, DbErrorSchema],
    }),
  )
  .middleware(Authentication)
  .prefix('/datasets');
