import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Config, Context, Effect, Layer, Redacted, Schedule } from 'effect';

/**
 * --agent
 * Service-role client, mirroring `SupabaseAdminLive` in the api workspace. It bypasses Row Level
 * Security, so these scripts must only run locally with the key from `data/.env`.
 */
export class SupabaseAdmin extends Context.Service<
  SupabaseAdmin,
  { readonly client: SupabaseClient }
>()('SupabaseAdmin') {}

export const SupabaseAdminLive = Layer.effect(
  SupabaseAdmin,
  Effect.gen(function* () {
    const url = yield* Config.String('SUPABASE_URL');
    const serviceRoleKey = yield* Config.Redacted('SUPABASE_SERVICE_ROLE_KEY');

    return {
      client: createClient(url, Redacted.value(serviceRoleKey), {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }),
);

export const isTransientStatus = (status: number | undefined): boolean =>
  status === undefined || status === 0 || status === 408 || status === 429 || status >= 500;

export const retryTransient = {
  schedule: Schedule.exponential('250 millis').pipe(Schedule.jittered),
  times: 5,
  while: (error: { readonly retryable: boolean }) => error.retryable,
};
