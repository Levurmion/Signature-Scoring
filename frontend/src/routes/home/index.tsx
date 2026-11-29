import { createFileRoute, redirect } from '@tanstack/react-router';

import { fetchClient } from '@/lib/api/client';
import { assertNever } from '@/lib/assert';
import { hasRole, useAuth } from '@/lib/auth';

import { AdminView } from './-views/AdminView';
import { ParticipantView } from './-views/ParticipantView';

export const Route = createFileRoute('/home/')({
  beforeLoad: async (): Promise<void> => {
    const result = await fetchClient
      .GET('/api/users/redirect', { cache: 'reload' })
      .catch(() => Promise.reject(redirect({ to: '/' })));

    if (!result.error) return;
    switch (result.error._tag) {
      case 'DbError':
      case 'UnauthorizedError':
        return Promise.reject(redirect({ to: '/' }));
      case 'NotFoundError':
        return Promise.reject(redirect({ to: '/sign-up', search: { provider: 'google' } }));
      default:
        return assertNever(result.error);
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const auth = useAuth();
  if (auth.kind === 'Checking') return null;
  if (hasRole(auth, 'admin')) return <AdminView />;
  return <ParticipantView />;
}
