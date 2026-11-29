import { QuestionSchema, type Question } from './schemas';

interface StoredQuestion {
  readonly id: number;
  readonly question: Question;
  readonly updatedAt: Date;
}

export const isCompleted = (question: Question): boolean =>
  QuestionSchema.match(question, {
    Rating: (r) => r.rating !== null && r.rating !== undefined,
    Pair: (p) => p.choice !== null && p.choice !== undefined,
  });

// --agent
// The completed question answered most recently: latest `updated_at`, which `PATCH
// /api/questions/:questionId` sets on every answer. Equal timestamps fall back to the higher id.
export const lastAnswered = <Q extends StoredQuestion>(
  questions: ReadonlyArray<Q>,
): Q | undefined =>
  questions.reduce<Q | undefined>(
    (latest, q) =>
      latest === undefined ||
      q.updatedAt.getTime() > latest.updatedAt.getTime() ||
      (q.updatedAt.getTime() === latest.updatedAt.getTime() && q.id > latest.id)
        ? q
        : latest,
    undefined,
  );

/**
 * --agent
 * Where a participant resumes: the question they answered last, or the first question (lowest id,
 * since `questions` comes sorted by id) when they haven't answered any. `undefined` only for a
 * dataset with no questions.
 */
export const resumeQuestion = <Q extends StoredQuestion>(
  questions: ReadonlyArray<Q>,
): Q | undefined => lastAnswered(questions.filter((q) => isCompleted(q.question))) ?? questions[0];
