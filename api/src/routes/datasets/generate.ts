import { Effect } from 'effect';

import { BadRequestError } from '../../lib/errors';
import type { Question } from './schemas';

type Random = () => number;

/** A whole number in `[0, max)`. */
const randomIndex = (max: number, random: Random): number => Math.floor(random() * max);

/** Swaps two slots in place; out-of-range indices are left alone. */
const swap = (items: Array<unknown>, i: number, j: number): void => {
  if (i === j || i >= items.length || j >= items.length) return;
  const a = items[i];
  const b = items[j];
  if (a === undefined || b === undefined) return;
  items[i] = b;
  items[j] = a;
};

/** Fisher–Yates shuffle into a new array. */
export const shuffle = <A>(items: ReadonlyArray<A>, random: Random = Math.random): Array<A> => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, random);
    swap(result, i, j);
  }
  return result;
};

/** `k` items without replacement, via a partial Fisher–Yates shuffle. */
export const sample = <A>(
  items: ReadonlyArray<A>,
  k: number,
  random: Random = Math.random,
): Array<A> => {
  const pool = [...items];
  for (let i = 0; i < k; i++) {
    const j = i + randomIndex(pool.length - i, random);
    swap(pool, i, j);
  }
  return pool.slice(0, k);
};

export const maxUniquePairs = (n: number): number => (n * (n - 1)) / 2;

/**
 * --agent
 * `k` distinct unordered pairs of different items. A sparse request picks random index pairs and
 * skips repeats; a dense one (more than half of all pairs) lists every pair and samples from it,
 * so neither case spins on collisions. Each pair's A/B order is then flipped at random so no
 * signature is systematically shown first.
 */
export const samplePairs = <A>(
  items: ReadonlyArray<A>,
  k: number,
  random: Random = Math.random,
): Array<readonly [A, A]> => {
  const n = items.length;
  const indexPairs: Array<readonly [number, number]> = [];

  if (k <= maxUniquePairs(n) / 2) {
    const seen = new Set<string>();
    while (indexPairs.length < k) {
      const a = randomIndex(n, random);
      const b = randomIndex(n, random);
      if (a === b) continue;
      const [i, j] = a < b ? [a, b] : [b, a];
      const key = `${i}:${j}`;
      if (seen.has(key)) continue;
      seen.add(key);
      indexPairs.push([i, j]);
    }
  } else {
    const all: Array<readonly [number, number]> = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push([i, j]);
    indexPairs.push(...sample(all, k, random));
  }

  return indexPairs.flatMap(([i, j]) => {
    const a = items[i];
    const b = items[j];
    if (a === undefined || b === undefined) return [];
    return [random() < 0.5 ? ([a, b] as const) : ([b, a] as const)];
  });
};

/**
 * --agent
 * Picks `signaturesCount` signatures (one rating question each) and `pairsCount` unique pairs
 * drawn only from those, then shuffles both kinds together so they are presented interleaved.
 */
export const buildQuestions = ({
  signatureIds,
  signaturesCount,
  pairsCount,
  random = Math.random,
}: {
  readonly signatureIds: ReadonlyArray<string>;
  readonly signaturesCount: number;
  readonly pairsCount: number;
  readonly random?: Random;
}): Effect.Effect<ReadonlyArray<Question>, BadRequestError> => {
  if (signaturesCount > signatureIds.length) {
    return Effect.fail(
      new BadRequestError({
        message: `signaturesCount (${signaturesCount}) exceeds the ${signatureIds.length} available signatures`,
      }),
    );
  }
  const maxPairs = maxUniquePairs(signaturesCount);
  if (pairsCount > maxPairs) {
    return Effect.fail(
      new BadRequestError({
        message: `pairsCount (${pairsCount}) exceeds the ${maxPairs} unique pairs possible from ${signaturesCount} signatures`,
      }),
    );
  }

  const selected = sample(signatureIds, signaturesCount, random);
  const ratings: Array<Question> = selected.map((signature_id) => ({
    _tag: 'Rating',
    signature_id,
    rating: null,
  }));
  const pairs: Array<Question> = samplePairs(selected, pairsCount, random).map(([a, b]) => ({
    _tag: 'Pair',
    signature_a_id: a,
    signature_b_id: b,
    choice: null,
  }));
  return Effect.succeed(shuffle([...ratings, ...pairs], random));
};
