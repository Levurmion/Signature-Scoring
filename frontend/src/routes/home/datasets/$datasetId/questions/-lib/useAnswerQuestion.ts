import { useQueryClient } from '@tanstack/react-query';

import { $api } from '@/lib/api/client';

import { withAnswer, type DatasetQuestions } from './answers';

export const datasetQuestionsInit = (datasetId: number) => ({
  params: { path: { datasetId: String(datasetId) } },
});

/**
 * --agent
 * Saves an answer the moment it changes. The cached question list is updated before the request
 * goes out, so the question's box turns green straight away. A failed save restores the list.
 *
 * All answers share one mutation scope, so TanStack Query sends them one at a time in the order
 * they were made: the last tap is always the one the server keeps.
 */
export const useAnswerQuestion = (datasetId: number) => {
  const queryClient = useQueryClient();
  const { queryKey } = $api.queryOptions(
    'get',
    '/api/datasets/{datasetId}/questions',
    datasetQuestionsInit(datasetId),
  );

  return $api.useMutation('patch', '/api/questions/{questionId}', {
    scope: { id: 'answer-question' },
    onMutate: async ({ params, body }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DatasetQuestions>(queryKey);
      if (previous) {
        queryClient.setQueryData<DatasetQuestions>(
          queryKey,
          withAnswer(previous, Number(params.path.questionId), body),
        );
      }
      return { previous };
    },
    onError: (_error, _variables, result) => {
      if (result?.previous) queryClient.setQueryData(queryKey, result.previous);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: $api.queryOptions('get', '/api/dataset').queryKey,
      }),
  });
};
