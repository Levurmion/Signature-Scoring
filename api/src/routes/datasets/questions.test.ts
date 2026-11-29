import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';

import { signatureIdsOf, withImageUrls } from './questions';
import type { Question } from './schemas';

const rating = (signature_id: string): Question => ({ _tag: 'Rating', signature_id, rating: null });
const pair = (a: string, b: string): Question => ({
  _tag: 'Pair',
  signature_a_id: a,
  signature_b_id: b,
  choice: null,
});

const questions = [
  { id: 1, question: pair('s2', 's1') },
  { id: 2, question: rating('s1') },
  { id: 3, question: rating('s2') },
];

const urls = new Map([
  ['s1', 'https://img/s1.png'],
  ['s2', 'https://img/s2.png'],
]);

describe('signatureIdsOf', () => {
  it('lists each signature the questions refer to once', () => {
    expect(signatureIdsOf(questions).toSorted()).toStrictEqual(['s1', 's2']);
  });
});

describe('withImageUrls', () => {
  it('attaches image URLs to rating and pair questions, keeping their order', () => {
    expect(Effect.runSync(withImageUrls(questions, urls))).toStrictEqual([
      {
        id: 1,
        question: {
          _tag: 'Pair',
          signature_a_id: 's2',
          signature_b_id: 's1',
          choice: null,
          image_a_url: 'https://img/s2.png',
          image_b_url: 'https://img/s1.png',
        },
      },
      {
        id: 2,
        question: {
          _tag: 'Rating',
          signature_id: 's1',
          rating: null,
          image_url: 'https://img/s1.png',
        },
      },
      {
        id: 3,
        question: {
          _tag: 'Rating',
          signature_id: 's2',
          rating: null,
          image_url: 'https://img/s2.png',
        },
      },
    ]);
  });

  it('fails with a DbError when a question refers to a missing signature', () => {
    const exit = Effect.runSyncExit(withImageUrls([{ id: 4, question: rating('gone') }], urls));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain('DbError');
  });
});
