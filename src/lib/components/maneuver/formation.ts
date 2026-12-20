/**
 * The maneuver sandbox, in-plane. The viewer supplies the target distribution
 * (a drawn formation, resampled into one point per agent: a uniform discrete
 * measure); the solver supplies the transport plan.
 *
 * 2D points are [u, w]: u along-track (right), w radial (up). In the CW frame
 * that is r = [w, u, 0].
 */
import type { Vec3 } from '$lib/scene/objects/swarm/cw';
import {
  holdAt,
  makeAgents,
  nearestMatch,
  plan,
  planCost,
  rng,
  type AgentClass,
  type Plan,
  type Target,
  withMatch
} from '$lib/scene/objects/swarm/scenario';

export type P2 = [number, number];

/** Nimble craft and heavy ones that cost three times as much to move. */
export const SANDBOX_CLASSES: readonly AgentClass[] = [
  { count: 5, size: 1, weight: 1, transfer: 7 },
  { count: 3, size: 1.7, weight: 3, transfer: 8.5 }
];
export const AGENTS = SANDBOX_CLASSES.reduce((s, c) => s + c.count, 0);

/** The visible plane, in world units: u ∈ [-W, W], w ∈ [-H, H]. */
export const W = 3;
export const H = 1.9;

export const toR = ([u, w]: P2): Vec3 => [w, u, 0];
export const toP = (r: Vec3): P2 => [r[1], r[0]];

/** The fleet waits in a loose cluster on the left (behind, along-track). */
export function sandboxAgents(seed: number) {
  return makeAgents(rng(seed), SANDBOX_CLASSES, {
    centre: [0, -2.1, 0],
    spread: [0.5, 0.32, 0]
  });
}

const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * n points evenly spaced by arc length along a stroke. An open stroke keeps
 * both ends; a closed one (ends within 12% of its length) spaces them around
 * the loop.
 */
export function resample(stroke: P2[], n: number): P2[] {
  if (stroke.length === 0 || n <= 0) return [];
  const cum = [0];
  for (let k = 1; k < stroke.length; k++) cum.push(cum[k - 1] + dist(stroke[k - 1], stroke[k]));
  const length = cum[cum.length - 1];
  if (length === 0) return Array.from({ length: n }, () => [...stroke[0]] as P2);
  const closed = stroke.length > 2 && dist(stroke[0], stroke[stroke.length - 1]) < 0.12 * length;
  const path = closed ? [...stroke, stroke[0]] : stroke;
  if (closed) cum.push(length + dist(stroke[stroke.length - 1], stroke[0]));
  const total = cum[cum.length - 1];
  const step = closed ? total / n : n > 1 ? total / (n - 1) : 0;
  const out: P2[] = [];
  let seg = 0;
  for (let k = 0; k < n; k++) {
    const s = Math.min(total, k * step);
    while (seg < path.length - 2 && cum[seg + 1] < s) seg++;
    const span = cum[seg + 1] - cum[seg] || 1;
    const f = (s - cum[seg]) / span;
    const a = path[seg];
    const b = path[seg + 1];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/** Preset formations, centred to the right of the fleet. */
const CX = 0.9;
export const PRESETS: { id: string; label: string; stroke: () => P2[] }[] = [
  {
    id: 'ring',
    label: 'Ring',
    stroke: () =>
      Array.from({ length: 65 }, (_, k) => {
        const a = (k / 64) * Math.PI * 2 * 0.999;
        return [CX + 1.15 * Math.cos(a), 1.15 * Math.sin(a)] as P2;
      })
  },
  {
    id: 'line',
    label: 'Line',
    stroke: () => [
      [CX, 1.4],
      [CX, -1.4]
    ]
  },
  {
    id: 'chevron',
    label: 'Chevron',
    stroke: () => [
      [CX - 0.6, 1.3],
      [CX + 0.7, 0],
      [CX - 0.6, -1.3]
    ]
  },
  {
    // The letter K: a stem, then the two arms from its middle.
    id: 'k',
    label: 'K',
    stroke: () => [
      [CX - 0.55, 1.4],
      [CX - 0.55, -1.4],
      [CX - 0.55, 0],
      [CX + 0.65, 1.4],
      [CX - 0.55, 0],
      [CX + 0.65, -1.4]
    ]
  }
];

/**
 * n distinct formation points from a stroke. A stroke that retraces itself
 * (the K's arms start from the stem) would stack points, so near-duplicates
 * are dropped and the stroke resampled more finely until n remain.
 */
export function formationFrom(stroke: P2[], n = AGENTS): P2[] {
  let m = n;
  for (let tries = 0; tries < 6; tries++) {
    const pts = resample(stroke, m);
    const kept: P2[] = [];
    for (const p of pts) if (kept.every((q) => dist(p, q) > 0.12)) kept.push(p);
    if (kept.length >= n) return kept.slice(0, n);
    m += n - kept.length;
  }
  return resample(stroke, n);
}

export interface Solved {
  targets: Target[];
  optimal: Plan;
  nearest: Plan;
  cost: { optimal: number; nearest: number };
}

/** Rendezvous at the drawn points: optimal (Δv) and nearest-distance plans. */
export function solve(seed: number, formation: P2[]): Solved {
  const targets = formation.map((p) => holdAt(toR(p)));
  const optimal = plan(targets, sandboxAgents(seed), 0, 0);
  const nearest = withMatch(optimal, nearestMatch(optimal, targets));
  return {
    targets,
    optimal,
    nearest,
    cost: { optimal: planCost(optimal), nearest: planCost(nearest) }
  };
}
