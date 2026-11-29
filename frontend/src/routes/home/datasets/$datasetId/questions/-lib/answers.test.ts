import { describe, expect, it } from 'vitest';

import { isAnswered, withAnswer, type DatasetQuestions } from './answers';

const questions: DatasetQuestions = [
  {
    id: 1,
    question: { _tag: 'Rating', signature_id: 's-1', rating: null, image_url: 'a.png' },
  },
  {
    id: 2,
    question: {
      _tag: 'Pair',
      signature_a_id: 's-1',
      signature_b_id: 's-2',
      choice: null,
      image_a_url: 'a.png',
      image_b_url: 'b.png',
    },
  },
];

describe('isAnswered', () => {
  it('is false until a rating or choice is set, and true for a false choice', () => {
    expect(questions.map(isAnswered)).toEqual([false, false]);
    const answered = withAnswer(withAnswer(questions, 1, { _tag: 'Rating', rating: 3 }), 2, {
      _tag: 'Pair',
      choice: false,
    });
    expect(answered.map(isAnswered)).toEqual([true, true]);
  });
});

describe('withAnswer', () => {
  it('writes the answer into the matching question only', () => {
    const next = withAnswer(questions, 2, { _tag: 'Pair', choice: true });
    expect(next[1]?.question).toMatchObject({ _tag: 'Pair', choice: true, image_a_url: 'a.png' });
    expect(next[0]).toBe(questions[0]);
  });

  it('ignores an answer whose type does not match the question', () => {
    const next = withAnswer(questions, 1, { _tag: 'Pair', choice: true });
    expect(next).toEqual(questions);
  });
});
