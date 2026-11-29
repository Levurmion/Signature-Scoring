import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication, RequireAdmin } from '../../auth';
import { BadRequestErrorSchema, DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import {
  GenerateDatasetRequest,
  GenerateDatasetResponse,
  GetDatasetByIdResponse,
  GetDatasetsResponse,
} from './schemas';

export const datasetsApiGroup = HttpApiGroup.make('datasets')
  .add(
    HttpApiEndpoint.get('get-datasets', '/', {
      success: GetDatasetsResponse.pipe(HttpApiSchema.status(200)),
      error: DbErrorSchema,
    }),
  )
  .add(
    HttpApiEndpoint.get('get-dataset-by-id', '/:datasetid', {
      success: GetDatasetByIdResponse.pipe(HttpApiSchema.status(200)),
      error: NotFoundErrorSchema,
    }),
  )
  .middleware(Authentication)
  .prefix('/datasets');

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
