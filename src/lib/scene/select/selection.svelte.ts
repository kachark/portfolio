/**
 * Select, scan, act. One entry at a time is selected (the page's shallow
 * route says which); the objects outside, the arm's projector and the swarm
 * read this to lock, scan and fly what the viewer commands.
 *
 * - `slug`: the selected entry, or null.
 * - `command`: a formation drawn on the swarm's tactical plot, in the swarm's
 *   own frame (along-track, radial). `id` changes for each new command.
 * - `swarm`: what the real swarm reports back to the plot.
 */
import type { P2 } from '$lib/components/maneuver/formation';

export interface SwarmReport {
  /** Each craft's position (along-track, radial) and drawn size. */
  agents: P2[];
  sizes: number[];
  /** Where the formation's slots are now (they wheel until commanded). */
  slots: P2[];
  /** The plan being flown for the last command: slot per craft, and its arcs. */
  match: number[] | null;
  arcs: P2[][] | null;
  /** Weighted Δv of the plan, and of the nearest-distance assignment. */
  cost: { optimal: number; nearest: number } | null;
  phase: 'idle' | 'maneuver' | 'holding';
}

export const selection = $state<{
  slug: string | null;
  /** Live range to the locked object, km (scene units). */
  range: number | null;
  command: { id: number; formation: P2[] } | null;
  swarm: SwarmReport;
}>({
  slug: null,
  range: null,
  command: null,
  swarm: { agents: [], sizes: [], slots: [], match: null, arcs: null, cost: null, phase: 'idle' }
});

let commands = 0;
/** Fly the real swarm to this formation (from the tactical plot). */
export function commandSwarm(formation: P2[]) {
  selection.command = { id: ++commands, formation };
}

/** Designation for an object outside, from its entry's manifest order. */
export const designation = (order: number, object: string) =>
  `TGT-${String(order).padStart(2, '0')} · ${object.toUpperCase()}`;
