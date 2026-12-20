/**
 * One round of the swarm: a heterogeneous fleet of agents is assigned once to
 * a moving formation of targets, with a cost that follows the dynamics (CW
 * two-impulse Δv, weighted by each agent's class) rather than distance.
 */
import { assign } from './hungarian';
import {
  norm,
  onOrbit,
  propagate,
  sub,
  transferVelocity,
  type Orbit,
  type State,
  type Vec3
} from './cw';

/** Mean motion: one wheel of the formation every ~37 s. */
export const N = 0.17;

/** Agent classes: small and nimble to large and costly to move. */
export const CLASSES = [
  { count: 12, size: 1, weight: 1, transfer: 7 },
  { count: 8, size: 1.45, weight: 1.7, transfer: 8.5 },
  { count: 4, size: 2, weight: 2.8, transfer: 10 }
] as const;
export const COUNT = CLASSES.reduce((s, c) => s + c.count, 0);

/** Agents settle just behind their target on the same orbit: alongside it. */
const SLOT_LAG = 0.07;

export type Rng = () => number;
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** The target formation: concentric natural orbits, spread in phase. */
export function makeTargets(r: Rng, count = COUNT): Orbit[] {
  const rings = [0.32, 0.52, 0.72];
  return Array.from({ length: count }, (_, k) => {
    const ring = k % rings.length;
    return {
      a: rings[ring] + (r() - 0.5) * 0.06,
      phase: (k / count) * Math.PI * 2 * 3 + ring * 0.7 + (r() - 0.5) * 0.3,
      yc: 0,
      zAmp: (r() - 0.5) * 0.5,
      zPhase: r() * Math.PI * 2
    };
  });
}

export interface Agent {
  cls: number;
  size: number;
  weight: number;
  transfer: number;
  /** State when the round starts (at rest). */
  start: State;
}

/** The fleet gathers in a loose cluster to one side of the formation. */
export function makeAgents(r: Rng): Agent[] {
  const angle = r() * Math.PI * 2;
  const centre: Vec3 = [1.0 * Math.sin(angle), 1.9 * Math.cos(angle), (r() - 0.5) * 0.6];
  const agents: Agent[] = [];
  CLASSES.forEach((c, cls) => {
    for (let k = 0; k < c.count; k++) {
      agents.push({
        cls,
        size: c.size,
        weight: c.weight,
        transfer: c.transfer * (0.92 + r() * 0.16),
        start: {
          r: [centre[0] + gauss(r) * 0.22, centre[1] + gauss(r) * 0.3, centre[2] + gauss(r) * 0.18],
          v: [0, 0, 0]
        }
      });
    }
  });
  return agents;
}

export const slotOf = (o: Orbit): Orbit => ({ ...o, phase: o.phase - SLOT_LAG });

export interface Plan {
  /** Absolute time the round starts, and when the assignment is made. */
  t0: number;
  tAssign: number;
  agents: Agent[];
  /** Target index for each agent. */
  match: number[];
  /** State of each agent at tAssign, and the velocity it burns to. */
  depart: State[];
  v0: Vec3[];
  cost: number[][];
}

/** Each agent's state at the moment of assignment (it coasts until then). */
function departures(agents: Agent[], lead: number) {
  return agents.map((a) => propagate(a.start, N, lead));
}

/** Weighted two-impulse Δv to leave `dep` and fall in at target's slot. */
export function pairCost(agent: Agent, dep: State, target: Orbit, tAssign: number) {
  const arrive = onOrbit(slotOf(target), N, tAssign + agent.transfer);
  const v0 = transferVelocity(dep.r, arrive.r, N, agent.transfer);
  const end = propagate({ r: dep.r, v: v0 }, N, agent.transfer);
  const dv = norm(sub(v0, dep.v)) + norm(sub(arrive.v, end.v));
  return { cost: agent.weight * dv, v0 };
}

export function plan(targets: Orbit[], agents: Agent[], t0: number, lead: number): Plan {
  const tAssign = t0 + lead;
  const depart = departures(agents, lead);
  const v0s: Vec3[][] = [];
  const cost = agents.map((a, i) =>
    targets.map((t, j) => {
      const p = pairCost(a, depart[i], t, tAssign);
      (v0s[i] ??= [])[j] = p.v0;
      return p.cost;
    })
  );
  const match = assign(cost);
  return { t0, tAssign, agents, match, depart, v0: match.map((j, i) => v0s[i][j]), cost };
}

/** Where agent i is at absolute time t, and whether it has arrived. */
export function agentAt(p: Plan, targets: Orbit[], i: number, t: number): Vec3 {
  const a = p.agents[i];
  if (t < p.tAssign) return propagate(a.start, N, Math.max(0, t - p.t0)).r;
  const dt = t - p.tAssign;
  if (dt < a.transfer) return propagate({ r: p.depart[i].r, v: p.v0[i] }, N, dt).r;
  return onOrbit(slotOf(targets[p.match[i]]), N, t).r;
}
