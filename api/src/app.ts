import { Layer } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

import { Api } from './api';
import { AuthenticationLive, RequireAdminLive } from './auth';
import { DbLive } from './db';
import { AuthApiLive } from './routes/auth';
import { DatasetsApiLive } from './routes/datasets';
import { HealthApiLive } from './routes/health';
import { HelloApiLive } from './routes/hello';
import { QuestionsApiLive } from './routes/questions';
import { UsersApiLive } from './routes/users';
import { SupabaseAdminLive, SupabaseLive } from './supabase';

export const ApiLive = HttpApiBuilder.layer(Api, { openapiPath: '/api/doc' }).pipe(
  Layer.provide(AuthApiLive),
  Layer.provide(DatasetsApiLive),
  Layer.provide(HealthApiLive),
  Layer.provide(HelloApiLive),
  Layer.provide(QuestionsApiLive),
  Layer.provide(UsersApiLive),
  Layer.provide(DbLive),
  Layer.provide(AuthenticationLive),
  Layer.provide(RequireAdminLive),
  Layer.provide(SupabaseLive),
  Layer.provide(SupabaseAdminLive),
);
