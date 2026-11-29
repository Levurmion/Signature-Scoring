import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';

import { Authentication, RequireAdmin } from '../../auth';
import { DbErrorSchema, NotFoundErrorSchema } from '../../lib/errors';
import { GetUsersResponse, SignUpResponse } from './schemas';

export const usersApiGroup = HttpApiGroup.make('users')
  .add(
    HttpApiEndpoint.get('redirect', '/redirect', {
      success: SignUpResponse.pipe(HttpApiSchema.status(200)),
      error: [NotFoundErrorSchema, DbErrorSchema],
    }),
  )
  .middleware(Authentication)
  .prefix('/users');

export const usersAdminApiGroup = HttpApiGroup.make('usersAdmin')
  .add(
    HttpApiEndpoint.get('get-users', '/', {
      success: GetUsersResponse.pipe(HttpApiSchema.status(200)),
      error: DbErrorSchema,
    }),
  )
  .middleware(RequireAdmin)
  .middleware(Authentication)
  .prefix('/usersAdmin');
