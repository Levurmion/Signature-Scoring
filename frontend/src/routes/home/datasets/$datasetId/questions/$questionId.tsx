import { createFileRoute, redirect } from '@tanstack/react-router';

import { authGuard } from '@/lib/auth/auth-guard';

import { QuestionView } from './-views/QuestionView';

const toId = (value: string): number => {
  const id = Number(value);
  if (!Number.isInteger(id)) throw redirect({ to: '/home' });
  return id;
};

export const Route = createFileRoute('/home/datasets/$datasetId/questions/$questionId')({
  params: {
    parse: ({ datasetId, questionId }) => ({
      datasetId: toId(datasetId),
      questionId: toId(questionId),
    }),
    stringify: ({ datasetId, questionId }) => ({
      datasetId: String(datasetId),
      questionId: String(questionId),
    }),
  },
  beforeLoad: authGuard,
  component: RouteComponent,
});

function RouteComponent() {
  const { datasetId, questionId } = Route.useParams();
  return <QuestionView datasetId={datasetId} questionId={questionId} />;
}
