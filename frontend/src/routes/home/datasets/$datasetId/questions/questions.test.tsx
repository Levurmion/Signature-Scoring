import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routeTree } from '@/routeTree.gen';

// --agent
// `openapi-fetch` captures `fetch` when the API client module loads, so the stub must exist before
// any import runs. Dataset 7 has a rating question (id 1) and a pair question (id 2). Every request
// is recorded in `requests`; `api.failAnswers` makes every PATCH fail, and `api.holdQuestions`
// keeps the question list pending until `api.release()` is called.
const { api, requests } = vi.hoisted(() => {
  const seen: Array<{ readonly method: string; readonly path: string; readonly body: unknown }> =
    [];
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- reassigned per held request
  let release = () => {};
  const fakeApi = {
    failAnswers: false,
    holdQuestions: false,
    release: () => release(),
  };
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

  // oxlint-disable-next-line unicorn/consistent-function-scoping -- vi.hoisted runs before module scope exists
  const questions = () => [
    {
      id: 1,
      question: { _tag: 'Rating', signature_id: 's-1', rating: null, image_url: '/img/s-1.png' },
    },
    {
      id: 2,
      question: {
        _tag: 'Pair',
        signature_a_id: 's-1',
        signature_b_id: 's-2',
        choice: null,
        image_a_url: '/img/s-1.png',
        image_b_url: '/img/s-2.png',
      },
    },
  ];

  const respond = (method: string, path: string) => {
    if (path === '/api/auth/session') {
      return Promise.resolve(json(200, { email: 'p@example.com', roles: [] }));
    }
    if (path === '/api/datasets/7/questions') {
      const response = json(200, questions());
      return fakeApi.holdQuestions
        ? new Promise<Response>((resolve) => {
            release = () => resolve(response);
          })
        : Promise.resolve(response);
    }
    if (path === '/api/datasets/9/questions') {
      return Promise.resolve(json(404, { _tag: 'NotFoundError', message: 'Dataset not found' }));
    }
    if (method === 'PATCH' && path.startsWith('/api/questions/')) {
      return Promise.resolve(
        fakeApi.failAnswers
          ? json(500, { _tag: 'DbError', message: 'boom' })
          : json(200, { id: Number(path.split('/').at(-1)), question: questions()[0]?.question }),
      );
    }
    return Promise.resolve(json(200, { status: 'ok' }));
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
  api.failAnswers = false;
  api.holdQuestions = false;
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
  return router;
};

const box = (n: number) => screen.getByRole('link', { name: new RegExp(`^Question ${n},`) });

describe('/home/datasets/:datasetId/questions/:questionId', () => {
  it('shows a loading state until the questions arrive', async () => {
    api.holdQuestions = true;
    renderAt('/home/datasets/7/questions/1');

    expect(await screen.findByText('Loading questions...')).toBeInTheDocument();
    api.release();
    expect(await screen.findByText('1/2')).toBeInTheDocument();
    expect(screen.queryByText('Loading questions...')).not.toBeInTheDocument();
  });

  it('shows the rating question with its image, a 1–7 scale and a box per question', async () => {
    renderAt('/home/datasets/7/questions/1');

    expect(await screen.findByRole('img', { name: 'Signature' })).toHaveAttribute(
      'src',
      '/img/s-1.png',
    );
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      expect(screen.getByRole('radio', { name: `Rate ${n}` })).toBeInTheDocument();
    }
    expect(box(1)).toHaveAttribute('aria-current', 'page');
    expect(box(1)).toHaveAccessibleName('Question 1, unanswered');
    expect(box(2)).toHaveAccessibleName('Question 2, unanswered');
    expect(screen.getByRole('button', { name: 'Previous question' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/home');
  });

  it('saves a rating as soon as it is picked and marks the box answered', async () => {
    const user = userEvent.setup();
    renderAt('/home/datasets/7/questions/1');

    await user.click(await screen.findByRole('radio', { name: 'Rate 5' }));

    expect(box(1)).toHaveAccessibleName('Question 1, answered');
    await waitFor(() =>
      expect(requests).toContainEqual({
        method: 'PATCH',
        path: '/api/questions/1',
        body: { _tag: 'Rating', rating: 5 },
      }),
    );
  });

  it('moves with Next and Previous and updates the counter', async () => {
    const user = userEvent.setup();
    const router = renderAt('/home/datasets/7/questions/1');

    await user.click(await screen.findByRole('link', { name: 'Next question' }));
    expect(await screen.findByText('2/2')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/home/datasets/7/questions/2');
    expect(screen.getByRole('button', { name: 'Next question' })).toBeDisabled();

    await user.click(screen.getByRole('link', { name: 'Previous question' }));
    expect(await screen.findByText('1/2')).toBeInTheDocument();
  });

  it('opens a question from its box and saves a left choice as true', async () => {
    const user = userEvent.setup();
    renderAt('/home/datasets/7/questions/1');

    await screen.findByText('1/2');
    await user.click(box(2));

    expect(await screen.findByRole('img', { name: 'Left signature' })).toHaveAttribute(
      'src',
      '/img/s-1.png',
    );
    expect(screen.getByRole('img', { name: 'Right signature' })).toHaveAttribute(
      'src',
      '/img/s-2.png',
    );
    await user.click(screen.getByRole('radio', { name: 'Left' }));

    expect(box(2)).toHaveAccessibleName('Question 2, answered');
    await waitFor(() =>
      expect(requests).toContainEqual({
        method: 'PATCH',
        path: '/api/questions/2',
        body: { _tag: 'Pair', choice: true },
      }),
    );
  });

  it('puts the box back to unanswered when saving fails', async () => {
    api.failAnswers = true;
    const user = userEvent.setup();
    renderAt('/home/datasets/7/questions/1');

    await user.click(await screen.findByRole('radio', { name: 'Rate 3' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your answer');
    expect(box(1)).toHaveAccessibleName('Question 1, unanswered');
  });

  it("says so when the dataset isn't found", async () => {
    renderAt('/home/datasets/9/questions/1');

    expect(await screen.findByText('This questionnaire could not be found.')).toBeInTheDocument();
  });

  it("offers the first question when the question isn't in the dataset", async () => {
    renderAt('/home/datasets/7/questions/99');

    expect(await screen.findByText('Question not found.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the first question' })).toHaveAttribute(
      'href',
      '/home/datasets/7/questions/1',
    );
  });
});
