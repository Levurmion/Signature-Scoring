import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication, RequireAdmin } from '../../auth';
import { DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import { GetDatasetByIdResponse, GetDatasetsResponse } from './schemas';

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
  .add(HttpApiEndpoint.post('generate-dataset', '/generate'))
  .middleware(RequireAdmin)
  .middleware(Authentication)
  .prefix('/datasets');
