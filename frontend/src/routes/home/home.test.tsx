import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routeTree } from '@/routeTree.gen';

// --agent
// `openapi-fetch` captures `fetch` when the API client module loads, so the stub must exist before
// any import runs. Each test sets the signed-in user's roles through `api`.
const { api } = vi.hoisted(() => {
  const fakeApi = { roles: [] as Array<string> };
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- vi.hoisted runs before module scope exists
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  // Node's `Request` (unlike a browser's) cannot resolve the client's relative `/api/...` URLs.
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
    }
  };

  const profile = {
    id: 'admin-1',
    name: 'Admin',
    age: 40,
    education: 'Doctorate',
    first_language: 'English',
    fluency: 5,
  };

  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(new Request(input, init).url).pathname;
    switch (path) {
      case '/api/auth/session':
        return Promise.resolve(json(200, { email: 'a@example.com', roles: fakeApi.roles }));
      case '/api/users/redirect':
        return Promise.resolve(json(200, profile));
      case '/api/users':
        return Promise.resolve(
          json(200, [
            {
              id: 'u-1',
              name: 'Ada Lovelace',
              age: 36,
              education: "Master's degree (or equivalent)",
              first_language: 'English',
              fluency: 4,
            },
          ]),
        );
      default:
        return Promise.resolve(json(200, { status: 'ok' }));
    }
  };
  return { api: fakeApi };
});

afterEach(() => {
  api.roles = [];
});

const renderAt = (url: string) => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: new QueryClient() },
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
};

describe('/home', () => {
  it('shows an admin the list of users', async () => {
    api.roles = ['admin'];
    renderAt('/home');

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.queryByText('Academic Proficiency')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });

  it('shows everyone else the questionnaire start', async () => {
    renderAt('/home');

    expect(await screen.findByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
  });
});
