import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication, RequireAdmin } from '../../auth';
import { BadRequestErrorSchema, DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import { GenerateDatasetRequest, GenerateDatasetResponse, GetDatasetResponse } from './schemas';

// --agent
// Participants only ever see their latest dataset, so there is a single `GET /api/dataset` and no
// way to address older ones by id. Admin dataset routes stay under `/datasets`.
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
