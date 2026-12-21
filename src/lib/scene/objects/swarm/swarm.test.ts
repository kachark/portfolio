import { describe, expect, it } from 'vitest';
import { assign, totalCost } from './hungarian';
import { norm, onOrbit, propagate, sub, transferVelocity } from './cw';
import {
  agentAt,
  alongside,
  arrivalOf,
  holdAt,
  makeAgents,
  makeTargets,
  N,
  nearestMatch,
  plan,
  planCost,
  rng,
  slotOf,
  transferOf,
  withMatch
} from './scenario';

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
  const orbits = makeTargets(rng(1));
  const targets = orbits.map(alongside);
  const agents = makeAgents(rng(2));
  const p = plan(targets, agents, 0, 2);

  it('agentAt writes the same position into `out` as it returns without one', () => {
    const out: [number, number, number] = [0, 0, 0];
    const end = arrivalOf(p) + 3;
    for (let t = -1; t < end; t += 0.37)
      agents.forEach((_, i) => {
        const fresh = [...agentAt(p, targets, i, t)];
        expect(agentAt(p, targets, i, t, out)).toBe(out);
        out.forEach((v, k) => expect(v).toBeCloseTo(fresh[k], 12));
      });
  });

  it('is a one-to-one assignment of a small two-class fleet', () => {
    expect(agents.length).toBeGreaterThanOrEqual(6);
    expect(agents.length).toBeLessThanOrEqual(8);
    expect(new Set(agents.map((a) => a.size)).size).toBe(2);
    expect(new Set(p.match).size).toBe(agents.length);
  });

  it('agents arrive alongside their moving target and stay there', () => {
    agents.forEach((a, i) => {
      const t = p.tAssign + a.transfer;
      const slot = onOrbit(slotOf(orbits[p.match[i]]), N, t).r;
      const arriving = agentAt(p, targets, i, t - 1e-6);
      expect(norm(sub(arriving, slot))).toBeLessThan(1e-4);
      const later = agentAt(p, targets, i, t + 20);
      const target = onOrbit(orbits[p.match[i]], N, t + 20).r;
      expect(norm(sub(later, target))).toBeLessThan(0.2);
    });
  });

  it('the two burns take the agent from its coast onto the target', () => {
    agents.forEach((a, i) => {
      const x = transferOf(p, i);
      const v0 = [0, 1, 2].map((k) => p.depart[i].v[k] + x.dv1[k]);
      expect(norm(sub(v0 as [number, number, number], x.v0))).toBeLessThan(1e-12);
      const end = propagate({ r: p.depart[i].r, v: x.v0 }, N, a.transfer);
      const arrive = targets[p.match[i]](p.tAssign + a.transfer);
      const v1 = [0, 1, 2].map((k) => end.v[k] + x.dv2[k]);
      expect(norm(sub(v1 as [number, number, number], arrive.v))).toBeLessThan(1e-9);
      expect(x.cost).toBeCloseTo(a.weight * (norm(x.dv1) + norm(x.dv2)), 12);
    });
    expect(arrivalOf(p)).toBe(p.tAssign + Math.max(...agents.map((a) => a.transfer)));
  });

  it('differs from nearest-distance assignment and beats it on Δv', () => {
    let differs = 0;
    for (let seed = 0; seed < 20; seed++) {
      const ts = makeTargets(rng(100 + seed)).map(alongside);
      const q = plan(ts, makeAgents(rng(200 + seed)), 0, 2);
      const byDistance = nearestMatch(q, ts);
      if (byDistance.some((j, i) => j !== q.match[i])) differs++;
      expect(planCost(q)).toBeLessThanOrEqual(planCost(q, byDistance) + 1e-9);
    }
    expect(differs).toBeGreaterThanOrEqual(15);
  });

  it('flies a given assignment, and holds a fixed point at rest', () => {
    const points = agents.map((_, k) => holdAt([0.4 * Math.sin(k), Math.cos(k), 0]));
    const q = plan(points, agents, 0, 0);
    const reversed = q.match.map((_, i) => q.match[q.match.length - 1 - i]);
    const r = withMatch(q, reversed);
    expect(planCost(r)).toBeGreaterThanOrEqual(planCost(q) - 1e-9);
    agents.forEach((a, i) => {
      const there = agentAt(r, points, i, a.transfer + 3);
      expect(norm(sub(there, points[reversed[i]](0).r))).toBeLessThan(1e-12);
    });
  });
});
