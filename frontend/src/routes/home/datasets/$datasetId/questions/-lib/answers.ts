import type { paths } from '@/lib/api/schema';

export type DatasetQuestions =
  paths['/api/datasets/{datasetId}/questions']['get']['responses'][200]['content']['application/json'];

export type DatasetQuestion = DatasetQuestions[number];

export type Answer =
  paths['/api/questions/{questionId}']['patch']['requestBody']['content']['application/json'];

export const isAnswered = ({ question }: DatasetQuestion): boolean =>
  question._tag === 'Rating'
    ? question.rating !== null && question.rating !== undefined
    : question.choice !== null && question.choice !== undefined;

/**
 * --agent
 * The cached question list with `answer` written into question `questionId`, used for the optimistic
 * update. An answer whose tag doesn't match the question's leaves the list unchanged, the same
 * mismatch the API rejects with a 400.
 */
export const withAnswer = (
  questions: DatasetQuestions,
  questionId: number,
  answer: Answer,
): DatasetQuestions =>
  questions.map((entry) => {
    if (entry.id !== questionId) return entry;
    const { question } = entry;
    if (question._tag === 'Rating' && answer._tag === 'Rating') {
      return { ...entry, question: { ...question, rating: answer.rating } };
    }
    if (question._tag === 'Pair' && answer._tag === 'Pair') {
      return { ...entry, question: { ...question, choice: answer.choice } };
    }
    return entry;
  });
