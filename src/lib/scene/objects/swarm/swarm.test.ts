import { describe, expect, it } from 'vitest';
import { assign, totalCost } from './hungarian';
import { norm, onOrbit, propagate, sub, transferVelocity } from './cw';
import { agentAt, makeAgents, makeTargets, N, plan, rng, slotOf } from './scenario';

function bruteForce(cost: number[][]): number {
  const n = cost.length;
  let best = Infinity;
  const perm = (row: number, used: boolean[], acc: number) => {
    if (row === n) return void (best = Math.min(best, acc));
    for (let j = 0; j < cost[0].length; j++) {
      if (used[j]) continue;
      used[j] = true;
      perm(row + 1, used, acc + cost[row][j]);
      used[j] = false;
    }
  };
  perm(0, [], 0);
  return best;
}

describe('assign (Hungarian)', () => {
  it('solves a known 3×3 case', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2]
    ];
    const a = assign(cost);
    expect(totalCost(cost, a)).toBe(5);
    expect(new Set(a).size).toBe(3);
  });

  it('matches brute force on random square and rectangular matrices', () => {
    const r = rng(7);
    for (let trial = 0; trial < 60; trial++) {
      const n = 1 + Math.floor(r() * 6);
      const m = n + Math.floor(r() * 3);
      const cost = Array.from({ length: n }, () => Array.from({ length: m }, () => r() * 10));
      const a = assign(cost);
      expect(new Set(a).size).toBe(n);
      a.forEach((j) => expect(j).toBeGreaterThanOrEqual(0));
      expect(totalCost(cost, a)).toBeCloseTo(bruteForce(cost), 9);
    }
  });

  it('handles empty input and rejects more rows than columns', () => {
    expect(assign([])).toEqual([]);
    expect(() => assign([[1], [2]])).toThrow();
  });
});

describe('Clohessy–Wiltshire', () => {
  it('keeps natural orbits closed under propagation', () => {
    const o = { a: 0.5, phase: 0.3, yc: 0.2, zAmp: 0.2, zPhase: 1 };
    const s = propagate(onOrbit(o, N, 0), N, 9);
    const e = onOrbit(o, N, 9);
    expect(norm(sub(s.r, e.r))).toBeLessThan(1e-9);
    expect(norm(sub(s.v, e.v))).toBeLessThan(1e-9);
  });

  it('transfer velocity reaches the requested point', () => {
    const r0: [number, number, number] = [0.3, -1.5, 0.2];
    const rf: [number, number, number] = [-0.4, 0.8, -0.1];
    const v0 = transferVelocity(r0, rf, N, 8);
    const end = propagate({ r: r0, v: v0 }, N, 8);
    expect(norm(sub(end.r, rf))).toBeLessThan(1e-9);
  });
});

describe('swarm plan', () => {
  const targets = makeTargets(rng(1));
  const agents = makeAgents(rng(2));
  const p = plan(targets, agents, 0, 2);

  it('is a one-to-one assignment', () => {
    expect(new Set(p.match).size).toBe(agents.length);
  });

  it('agents arrive alongside their moving target and stay there', () => {
    agents.forEach((a, i) => {
      const t = p.tAssign + a.transfer;
      const slot = onOrbit(slotOf(targets[p.match[i]]), N, t).r;
      const arriving = agentAt(p, targets, i, t - 1e-6);
      expect(norm(sub(arriving, slot))).toBeLessThan(1e-4);
      const later = agentAt(p, targets, i, t + 20);
      const target = onOrbit(targets[p.match[i]], N, t + 20).r;
      expect(norm(sub(later, target))).toBeLessThan(0.2);
    });
  });

  it('differs from nearest-neighbour (distance) assignment and beats it on Δv', () => {
    let differs = 0;
    let better = 0;
    for (let seed = 0; seed < 10; seed++) {
      const ts = makeTargets(rng(100 + seed));
      const as = makeAgents(rng(200 + seed));
      const q = plan(ts, as, 0, 2);
      const dist = q.depart.map((d) => ts.map((t) => norm(sub(d.r, onOrbit(t, N, q.tAssign).r))));
      const byDistance = assign(dist);
      if (byDistance.some((j, i) => j !== q.match[i])) differs++;
      if (totalCost(q.cost, q.match) < totalCost(q.cost, byDistance) - 1e-9) better++;
    }
    expect(differs).toBe(10);
    expect(better).toBe(10);
  });
});
