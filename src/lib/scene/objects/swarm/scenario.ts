/**
 * One round of the swarm: a heterogeneous fleet of agents is assigned once to
 * a moving formation of targets, with a cost that follows the dynamics (CW
 * two-impulse Δv, weighted by each agent's class) rather than distance.
 *
 * Shared by the porthole object (3D) and the maneuver sandbox (in-plane 2D).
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
  type Vec3,
  zeroState
} from './cw';

/** Mean motion: one wheel of the formation every ~37 s. */
export const N = 0.17;

export interface AgentClass {
  count: number;
  /** Drawn size, relative. */
  size: number;
  /** Cost per unit Δv (a heavier craft burns more fuel for the same Δv). */
  weight: number;
  /** Transfer time, seconds. */
  transfer: number;
}

/** The porthole fleet: a few nimble craft and a few heavy ones. */
export const CLASSES: readonly AgentClass[] = [
  { count: 4, size: 1, weight: 1, transfer: 7.5 },
  { count: 3, size: 1.9, weight: 2.2, transfer: 9.5 }
];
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

export interface TargetOptions {
  rings?: readonly number[];
  /** Cross-track spread; 0 keeps the formation in-plane (the 2D sandbox). */
  zSpread?: number;
}

/** The target formation: concentric natural orbits, spread in phase. */
export function makeTargets(r: Rng, count = COUNT, opts: TargetOptions = {}): Orbit[] {
  const rings = opts.rings ?? [0.44, 0.78];
  const zSpread = opts.zSpread ?? 0.5;
  const perRing = Math.ceil(count / rings.length);
  return Array.from({ length: count }, (_, k) => {
    const ring = k % rings.length;
    const slot = Math.floor(k / rings.length);
    return {
      a: rings[ring] + (r() - 0.5) * 0.06,
      phase: (slot / perRing) * Math.PI * 2 + ring * 0.9 + (r() - 0.5) * 0.4,
      yc: 0,
      zAmp: (r() - 0.5) * zSpread,
      zPhase: r() * Math.PI * 2
    };
  });
}

export interface Agent {
  cls: number;
  size: number;
  weight: number;
  transfer: number;
  /** Where it holds station (at rest) until the maneuver. */
  start: State;
}

export interface AgentOptions {
  /** Cluster spread: radial, along-track, cross-track. */
  spread?: Vec3;
  /** Distance of the cluster centre from the formation, along-track. */
  offset?: number;
  /** Fixed cluster centre; otherwise placed `offset` away at a random bearing. */
  centre?: Vec3;
}

/** The fleet gathers in a loose cluster to one side of the formation. */
export function makeAgents(
  r: Rng,
  classes: readonly AgentClass[] = CLASSES,
  opts: AgentOptions = {}
): Agent[] {
  const [sx, sy, sz] = opts.spread ?? [0.22, 0.3, 0.18];
  const offset = opts.offset ?? 1.9;
  const angle = r() * Math.PI * 2;
  const centre: Vec3 = opts.centre ?? [
    (offset / 1.9) * Math.sin(angle),
    offset * Math.cos(angle),
    sz ? (r() - 0.5) * 0.6 : 0
  ];
  const agents: Agent[] = [];
  classes.forEach((c, cls) => {
    for (let k = 0; k < c.count; k++) {
      agents.push({
        cls,
        size: c.size,
        weight: c.weight,
        transfer: c.transfer * (0.92 + r() * 0.16),
        start: {
          r: [centre[0] + gauss(r) * sx, centre[1] + gauss(r) * sy, centre[2] + gauss(r) * sz],
          v: [0, 0, 0]
        }
      });
    }
  });
  // Leave room for the deployed wings. One central craft plus a loose
  // perimeter, retaining the sampled depth and the sandbox's custom spread.
  if (!opts.spread && agents.length === 7) {
    agents.forEach(({ start }, i) => {
      const phase = angle + (i * Math.PI) / 3;
      const radius = i === 0 ? 0 : 0.57;
      start.r[0] = centre[0] + radius * Math.sin(phase) + (r() - 0.5) * 0.06;
      start.r[1] = centre[1] + radius * Math.cos(phase) + (r() - 0.5) * 0.06;
    });
  }
  return agents;
}

export const slotOf = (o: Orbit): Orbit => ({ ...o, phase: o.phase - SLOT_LAG });

/** A two-impulse transfer from one agent to one target's slot. */
export interface Transfer {
  /** Velocity right after the departure burn. */
  v0: Vec3;
  /** The two impulses: departure and arrival. */
  dv1: Vec3;
  dv2: Vec3;
  /** Weighted Δv: the assignment cost. */
  cost: number;
}

export interface Plan {
  /** Absolute time the round starts, and when the assignment is made. */
  t0: number;
  tAssign: number;
  agents: Agent[];
  /** Target index for each agent. */
  match: number[];
  /** State of each agent at tAssign. */
  depart: State[];
  /** Every agent–target transfer; cost[i][j] is transfers[i][j].cost. */
  transfers: Transfer[][];
  cost: number[][];
}

/**
 * Where an agent has to be, and how fast, to hold a target at time t: a slot
 * alongside a moving formation member, or a point held at rest.
 */
export type Target = (t: number, out?: State) => State;

/** Fall in just behind a member of a moving formation. */
export function alongside(o: Orbit): Target {
  const slot = slotOf(o);
  return (t, out) => onOrbit(slot, N, t, out);
}

/** Hold a fixed point of the frame (station-keeping is not counted). */
export const holdAt =
  (r: Vec3): Target =>
  (_t, out = zeroState()) => {
    out.r[0] = r[0];
    out.r[1] = r[1];
    out.r[2] = r[2];
    out.v[0] = out.v[1] = out.v[2] = 0;
    return out;
  };

/** Weighted two-impulse Δv to leave `dep` and arrive matched with `target`. */
export function transferTo(agent: Agent, dep: State, target: Target, tAssign: number): Transfer {
  const arrive = target(tAssign + agent.transfer);
  const v0 = transferVelocity(dep.r, arrive.r, N, agent.transfer);
  const end = propagate({ r: dep.r, v: v0 }, N, agent.transfer);
  const dv1 = sub(v0, dep.v);
  const dv2 = sub(arrive.v, end.v);
  return { v0, dv1, dv2, cost: agent.weight * (norm(dv1) + norm(dv2)) };
}

/**
 * Solve the round: the fleet holds station for `lead` seconds, then the
 * optimal assignment (Hungarian on the dynamics cost) is made and flown. Pass
 * `match` to fly a given assignment instead.
 */
export function plan(
  targets: Target[],
  agents: Agent[],
  t0: number,
  lead: number,
  match?: number[]
): Plan {
  const tAssign = t0 + lead;
  const depart = agents.map((a) => a.start);
  const transfers = agents.map((a, i) => targets.map((t) => transferTo(a, depart[i], t, tAssign)));
  const cost = transfers.map((row) => row.map((x) => x.cost));
  return { t0, tAssign, agents, match: match ?? assign(cost), depart, transfers, cost };
}

/** The same round flown with a different assignment. */
export const withMatch = (p: Plan, match: number[]): Plan => ({ ...p, match });

/** The intuitive answer: minimise total distance to the targets at tAssign. */
export function nearestMatch(p: Plan, targets: Target[]): number[] {
  const dist = p.depart.map((d) => targets.map((t) => norm(sub(d.r, t(p.tAssign).r))));
  return assign(dist);
}

export const planCost = (p: Plan, match = p.match) =>
  match.reduce((sum, j, i) => sum + p.cost[i][j], 0);

/** Where agent i is at absolute time t. */
/**
 * Where agent i is at time t. Pass `out` to write the position there without
 * allocating (the render loop); the result is then `out`.
 */
export function agentAt(p: Plan, targets: Target[], i: number, t: number, out?: Vec3): Vec3 {
  const a = p.agents[i];
  const scratch = out ? agentScratch : zeroState();
  let r: Vec3;
  if (t < p.tAssign) r = a.start.r;
  else if (t - p.tAssign < a.transfer) {
    departure.r = p.depart[i].r;
    departure.v = transferOf(p, i).v0;
    r = propagate(departure, N, t - p.tAssign, scratch).r;
  } else r = targets[p.match[i]](t, scratch).r;
  if (!out) return r;
  out[0] = r[0];
  out[1] = r[1];
  out[2] = r[2];
  return out;
}
// Scratch for agentAt: per-frame calls reuse these instead of allocating.
const agentScratch = zeroState();
const departure = zeroState();

export const transferOf = (p: Plan, i: number) => p.transfers[i][p.match[i]];

/** When the last agent arrives. */
export const arrivalOf = (p: Plan) => p.tAssign + Math.max(...p.agents.map((a) => a.transfer));
