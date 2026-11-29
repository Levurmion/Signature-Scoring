import { createFileRoute, redirect } from '@tanstack/react-router';

import { UserList } from '@/components/molecules/user-list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { fetchClient } from '@/lib/api/client';
import { assertNever } from '@/lib/assert';
import { hasRole, useAuth } from '@/lib/auth';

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
  if (hasRole(auth, 'admin')) return <UserList />;
  return (
    <Card>
      <CardContent>
        <p>Click start to begin the questionnaire.</p>
        <p>Your progress will be saved automatically. You may return to resume at any time.</p>
      </CardContent>
      <CardFooter className="justify-end">
        <Button>Start</Button>
      </CardFooter>
    </Card>
  );
}
