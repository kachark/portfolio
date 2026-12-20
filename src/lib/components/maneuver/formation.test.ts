import { describe, expect, it } from 'vitest';
import { AGENTS, formationFrom, PRESETS, resample, solve, type P2 } from './formation';

const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('resample', () => {
  it('spaces an open stroke evenly and keeps both ends', () => {
    const pts = resample(
      [
        [0, 0],
        [1, 0],
        [1, 2]
      ],
      7
    );
    expect(pts).toHaveLength(7);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[6][0]).toBeCloseTo(1, 12);
    expect(pts[6][1]).toBeCloseTo(2, 12);
    for (let k = 1; k < 7; k++)
      expect(pts[k - 1][0] + pts[k - 1][1]).toBeLessThan(pts[k][0] + pts[k][1]);
    expect(pts[2][0]).toBeCloseTo(1, 12); // 3 units long: every 0.5, so the corner is a sample
  });

  it('spaces a closed stroke around the loop', () => {
    const square: P2[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0.02]
    ];
    const pts = resample(square, 8);
    const gaps = pts.map((p, k) => gap(p, pts[(k + 1) % 8]));
    gaps.forEach((g) => expect(g).toBeGreaterThan(0.45));
    expect(gap(pts[0], pts[7])).toBeGreaterThan(0.45); // no doubled start point
  });

  it('handles degenerate strokes', () => {
    expect(resample([], 3)).toEqual([]);
    expect(resample([[0.5, 0.5]], 2)).toEqual([
      [0.5, 0.5],
      [0.5, 0.5]
    ]);
  });
});

describe('formations', () => {
  it('every preset gives one distinct point per agent', () => {
    for (const preset of PRESETS) {
      const pts = formationFrom(preset.stroke());
      expect(pts).toHaveLength(AGENTS);
      for (let a = 0; a < pts.length; a++)
        for (let b = a + 1; b < pts.length; b++) expect(gap(pts[a], pts[b])).toBeGreaterThan(0.1);
    }
  });

  it('the Δv plan never loses to nearest-distance, and usually beats it', () => {
    let wins = 0;
    let runs = 0;
    for (const preset of PRESETS) {
      for (let seed = 1; seed <= 10; seed++) {
        const s = solve(seed, formationFrom(preset.stroke()));
        expect(s.cost.optimal).toBeLessThanOrEqual(s.cost.nearest + 1e-9);
        expect(new Set(s.optimal.match).size).toBe(AGENTS);
        if (s.cost.optimal < s.cost.nearest - 1e-6) wins++;
        runs++;
      }
    }
    expect(wins / runs).toBeGreaterThan(0.8);
  });

  it('is reproducible from its seed', () => {
    const f = formationFrom(PRESETS[0].stroke());
    expect(solve(42, f).optimal.match).toEqual(solve(42, f).optimal.match);
  });
});
