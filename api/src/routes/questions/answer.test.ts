import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';

import type { Question } from '../datasets/schemas';
import { applyAnswer } from './answer';

const rating: Question = { _tag: 'Rating', signature_id: 's1', rating: null };
const pair: Question = { _tag: 'Pair', signature_a_id: 's1', signature_b_id: 's2', choice: null };

const failureMessage = (exit: Exit.Exit<unknown, unknown>) => {
  expect(Exit.isFailure(exit)).toBe(true);
  return JSON.stringify(exit);
};

describe('applyAnswer', () => {
  it('sets the rating on a rating question and keeps its signature', () => {
    expect(Effect.runSync(applyAnswer(1, rating, { _tag: 'Rating', rating: 6 }))).toStrictEqual({
      _tag: 'Rating',
      signature_id: 's1',
      rating: 6,
    });
  });

  it('sets the choice on a pair question and keeps both signatures', () => {
    expect(Effect.runSync(applyAnswer(2, pair, { _tag: 'Pair', choice: true }))).toStrictEqual({
      _tag: 'Pair',
      signature_a_id: 's1',
      signature_b_id: 's2',
      choice: true,
    });
  });

  it('overwrites an earlier answer', () => {
    const answered: Question = { ...rating, rating: 2 };
    expect(Effect.runSync(applyAnswer(1, answered, { _tag: 'Rating', rating: 7 }))).toMatchObject({
      rating: 7,
    });
  });

  it('rejects a pair answer for a rating question', () => {
    const message = failureMessage(
      Effect.runSyncExit(applyAnswer(1, rating, { _tag: 'Pair', choice: false })),
    );
    expect(message).toContain('BadRequestError');
    expect(message).toContain('Question 1 is a Rating question; a Pair answer was submitted');
  });

  it('rejects a rating answer for a pair question', () => {
    const message = failureMessage(
      Effect.runSyncExit(applyAnswer(2, pair, { _tag: 'Rating', rating: 3 })),
    );
    expect(message).toContain('BadRequestError');
  });
});
