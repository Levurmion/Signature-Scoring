import { describe, expect, it } from 'vitest';

import { isCompleted, resumeQuestion } from './progress';
import type { Question } from './schemas';

const rating = (value: 1 | 5 | null): Question => ({
  _tag: 'Rating',
  signature_id: 'sig-1',
  rating: value,
});
const pair = (choice: boolean | null): Question => ({
  _tag: 'Pair',
  signature_a_id: 'sig-1',
  signature_b_id: 'sig-2',
  choice,
});
const at = (id: number, question: Question, iso: string) => ({
  id,
  question,
  updatedAt: new Date(iso),
});

describe('isCompleted', () => {
  it('is true once a rating or choice is set, including a false choice', () => {
    expect(isCompleted(rating(5))).toBe(true);
    expect(isCompleted(pair(false))).toBe(true);
    expect(isCompleted(rating(null))).toBe(false);
    expect(isCompleted(pair(null))).toBe(false);
  });
});

describe('resumeQuestion', () => {
  it('falls back to the first question when nothing is answered', () => {
    const questions = [
      at(4, rating(null), '2026-11-01T00:00:03Z'),
      at(5, pair(null), '2026-11-01T00:00:01Z'),
    ];
    expect(resumeQuestion(questions)?.id).toBe(4);
  });

  it('picks the answered question with the latest updatedAt, not the highest id', () => {
    const questions = [
      at(1, rating(5), '2026-11-01T00:00:09Z'),
      at(2, pair(true), '2026-11-01T00:00:02Z'),
      at(3, rating(null), '2026-11-01T00:00:10Z'),
    ];
    expect(resumeQuestion(questions)?.id).toBe(1);
  });

  it('breaks an updatedAt tie with the higher id', () => {
    const questions = [
      at(1, rating(1), '2026-11-01T00:00:05Z'),
      at(2, pair(false), '2026-11-01T00:00:05Z'),
    ];
    expect(resumeQuestion(questions)?.id).toBe(2);
  });

  it('is undefined for an empty dataset', () => {
    expect(resumeQuestion([])).toBeUndefined();
  });
});
