import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routeTree } from '@/routeTree.gen';

// --agent
// `openapi-fetch` captures `fetch` when the API client module loads, so the stub must exist before
// any import runs. Each test sets the signed-in user's roles through `api`; every request is
// recorded in `requests` so tests can check what was sent.
const { api, requests } = vi.hoisted(() => {
  const seen: Array<{ readonly method: string; readonly path: string; readonly body: unknown }> =
    [];
  const fakeApi = { roles: [] as Array<string>, hasDataset: true };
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

  const respond = (method: string, path: string) => {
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
              progress: { datasetId: 7, total: 40, completed: 10 },
            },
            {
              id: 'u-2',
              name: 'Grace Hopper',
              age: 40,
              education: 'Doctorate (or equivalent)',
              first_language: 'French',
              fluency: 3,
              progress: null,
            },
          ]),
        );
      case '/api/dataset':
        return Promise.resolve(
          fakeApi.hasDataset
            ? json(200, {
                datasetId: 7,
                createdAt: '2026-11-01T00:00:00.000Z',
                total: 40,
                completed: 10,
                lastCompletedQuestionId: 3,
              })
            : json(404, { _tag: 'NotFoundError', message: 'No dataset has been generated' }),
        );
      case '/api/datasets/generate':
        return Promise.resolve(
          method === 'POST'
            ? json(201, { datasetId: 8, total: 40, ratingCount: 20, pairCount: 20 })
            : json(405, {}),
        );
      default:
        return Promise.resolve(json(200, { status: 'ok' }));
    }
  };

  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    return request.text().then((text) => {
      seen.push({ method: request.method, path, body: text ? JSON.parse(text) : undefined });
      return respond(request.method, path);
    });
  };
  return { api: fakeApi, requests: seen };
});

afterEach(() => {
  api.roles = [];
  api.hasDataset = true;
  requests.length = 0;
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
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
    expect(screen.queryByText('Academic Proficiency')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });

  it("shows each user's latest dataset progress, or that they have none", async () => {
    api.roles = ['admin'];
    renderAt('/home');

    expect(await screen.findByText('10/40')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: '10 of 40 questions completed' }),
    ).toBeInTheDocument();
    expect(screen.getByText('No dataset')).toBeInTheDocument();
  });

  it('generates a 20-signature, 20-pair dataset for a user and refreshes the list', async () => {
    api.roles = ['admin'];
    const user = userEvent.setup();
    renderAt('/home');

    const [firstButton] = await screen.findAllByRole('button', { name: 'Generate dataset' });
    if (!firstButton) throw new Error('expected a Generate dataset button');
    const usersFetchesBefore = requests.filter((r) => r.path === '/api/users').length;
    await user.click(firstButton);

    await waitFor(() =>
      expect(requests).toContainEqual({
        method: 'POST',
        path: '/api/datasets/generate',
        body: { userId: 'u-1', signaturesCount: 20, pairsCount: 20 },
      }),
    );
    await waitFor(() =>
      expect(requests.filter((r) => r.path === '/api/users').length).toBeGreaterThan(
        usersFetchesBefore,
      ),
    );
  });

  it("never fetches a participant's dataset for an admin", async () => {
    api.roles = ['admin'];
    renderAt('/home');

    await screen.findByText('Ada Lovelace');
    expect(requests.some((r) => r.path === '/api/dataset')).toBe(false);
  });

  it("shows a participant their latest dataset's progress and resumes at their last answer", async () => {
    renderAt('/home');

    expect(
      await screen.findByRole('progressbar', { name: '10 of 40 questions completed' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start' })).toHaveAttribute(
      'href',
      '/home/datasets/7/questions/3',
    );
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
  });

  it('asks a participant without a dataset to contact an admin, with Start disabled', async () => {
    api.hasDataset = false;
    renderAt('/home');

    expect(
      await screen.findByText(/please ask an admin to generate a dataset for you/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});
