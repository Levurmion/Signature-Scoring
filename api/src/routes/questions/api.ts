import { HttpApiBuilder } from 'effect/http-api';

import { Api } from '../../api';

// --agent
// No handlers yet. When the first one needs the database, switch to the `Effect.gen` form used by
// the other groups and read `Db` once while the layer is built (see `users/api.ts`).
export const QuestionsApiLive = HttpApiBuilder.group(Api, 'questions', (handlers) => handlers);
