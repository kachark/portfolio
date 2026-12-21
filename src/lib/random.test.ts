import { describe, expect, it } from 'vitest';
import { shuffle } from './random';

describe('shuffle', () => {
  it('returns a permutation and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input);
    expect(out).toHaveLength(input.length);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('puts every item first about equally often', () => {
    // A seeded LCG keeps the test deterministic.
    let state = 7;
    const random = () => (state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    const firsts = [0, 0, 0, 0];
    const runs = 8000;
    for (let i = 0; i < runs; i++) firsts[shuffle([0, 1, 2, 3], random)[0]]++;
    for (const n of firsts) expect(Math.abs(n / runs - 0.25)).toBeLessThan(0.02);
  });
});
