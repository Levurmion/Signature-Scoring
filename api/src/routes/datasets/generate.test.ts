import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';

import { buildQuestions, maxUniquePairs, samplePairs } from './generate';
import type { Question } from './schemas';

// --agent
// mulberry32: a tiny seeded generator so every run picks the same "random" signatures.
const seeded = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ids = Array.from({ length: 30 }, (_, i) => `sig-${i}`);

const build = (signaturesCount: number, pairsCount: number, seed = 1) =>
  Effect.runSyncExit(
    buildQuestions({ signatureIds: ids, signaturesCount, pairsCount, random: seeded(seed) }),
  );

const questionsOf = (signaturesCount: number, pairsCount: number, seed = 1) => {
  const exit = build(signaturesCount, pairsCount, seed);
  if (Exit.isFailure(exit)) throw new Error('expected questions');
  return exit.value;
};

const ratings = (qs: ReadonlyArray<Question>) =>
  qs.flatMap((q) => (q._tag === 'Rating' ? [q] : []));
const pairs = (qs: ReadonlyArray<Question>) => qs.flatMap((q) => (q._tag === 'Pair' ? [q] : []));
const pairKey = (a: string, b: string) => [a, b].toSorted().join('|');

describe('buildQuestions', () => {
  it('makes one rating question per selected signature, all distinct and from the input', () => {
    const rs = ratings(questionsOf(10, 5));
    expect(rs).toHaveLength(10);
    const selected = rs.map((r) => r.signature_id);
    expect(new Set(selected).size).toBe(10);
    for (const id of selected) expect(ids).toContain(id);
    for (const r of rs) expect(r.rating).toBeNull();
  });

  it('makes unique pairs of different signatures drawn only from the selected ones', () => {
    const qs = questionsOf(10, 20);
    const selected = new Set(ratings(qs).map((r) => r.signature_id));
    const ps = pairs(qs);
    expect(ps).toHaveLength(20);
    for (const p of ps) {
      expect(p.signature_a_id).not.toBe(p.signature_b_id);
      expect(selected.has(p.signature_a_id)).toBe(true);
      expect(selected.has(p.signature_b_id)).toBe(true);
      expect(p.choice).toBeNull();
    }
    expect(new Set(ps.map((p) => pairKey(p.signature_a_id, p.signature_b_id))).size).toBe(20);
  });

  it('can use every possible pair', () => {
    const ps = pairs(questionsOf(10, maxUniquePairs(10)));
    expect(ps).toHaveLength(45);
    expect(new Set(ps.map((p) => pairKey(p.signature_a_id, p.signature_b_id))).size).toBe(45);
  });

  it('interleaves rating and pair questions rather than grouping them', () => {
    const tags = questionsOf(10, 10).map((q) => q._tag);
    const firstPair = tags.indexOf('Pair');
    const lastRating = tags.lastIndexOf('Rating');
    expect(firstPair).toBeLessThan(lastRating);
  });

  it('rejects more signatures than are available', () => {
    const exit = build(ids.length + 1, 0);
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain('BadRequestError');
  });

  it('rejects more pairs than the selected signatures allow', () => {
    expect(Exit.isSuccess(build(5, 10))).toBe(true);
    const exit = build(5, 11);
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain('BadRequestError');
  });
});

describe('samplePairs', () => {
  it('shows each signature first in some pairs and second in others', () => {
    const ps = samplePairs(ids.slice(0, 10), 45, seeded(7));
    const firsts = new Set(ps.map(([a]) => a));
    const seconds = new Set(ps.map(([, b]) => b));
    expect(firsts.has('sig-9')).toBe(true);
    expect(seconds.has('sig-0')).toBe(true);
  });
});
