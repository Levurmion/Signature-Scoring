import { redirect } from '@tanstack/react-router';

import { fetchClient } from '../api/client';

export const authGuard = async (): Promise<void> => {
  const { data, error } = await fetchClient.GET('/api/auth/session').catch(() => {
    throw redirect({ to: '/' });
  });
  if (error && error._tag === 'UnauthorizedError' && !data) {
    throw redirect({ to: '/' });
  }
};
