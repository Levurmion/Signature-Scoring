import { HttpApiGroup } from 'effect/http-api';

import { Authentication } from '../../auth';

// --agent
// Scaffold for question endpoints, all served under `/api/questions`. Endpoints get added with
// `.add(...)` before `.middleware(Authentication)`, since group middleware only covers endpoints
// already in the group.
export const questionsApiGroup = HttpApiGroup.make('questions')
  .middleware(Authentication)
  .prefix('/questions');
