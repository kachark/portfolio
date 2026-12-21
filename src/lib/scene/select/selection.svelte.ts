/**
 * Acquire, lock, scan, act. Shared by the page, the cabin and the objects
 * outside.
 *
 * - `acquired`: the target being previewed: under the pointer, its manifest
 *   row hovered or focused, or tapped once on touch. No commitment.
 * - `locked`: the committed target, mirrored from the page's shallow route
 *   (/manifest/[slug]), so Back and Esc release and a deep link locks.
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

/** How the viewer last reached for something: decides what a press means. */
export type Input = 'mouse' | 'touch' | 'keyboard';

export const selection = $state<{
  acquired: string | null;
  locked: string | null;
  input: Input;
  command: { id: number; formation: P2[] } | null;
  swarm: SwarmReport;
}>({
  acquired: null,
  locked: null,
  input: 'mouse',
  command: null,
  swarm: { agents: [], sizes: [], slots: [], match: null, arcs: null, cost: null, phase: 'idle' }
});

/** Preview a target (pointer over it, or its row hovered or focused). */
export function acquire(slug: string) {
  selection.acquired = slug;
}

/**
 * The pointer or focus left a target. Clears the preview only if this target
 * still owns it (another may have taken it over), and never on touch, where
 * the preview stays up until the next tap.
 */
export function unacquire(slug: string) {
  if (selection.input !== 'touch' && selection.acquired === slug) selection.acquired = null;
}

/**
 * What a press on a target means. With a mouse or keyboard it locks at once;
 * on touch the first tap acquires (brackets and a tag with an Open button)
 * and a second tap on the same target locks.
 */
export function pressIntent(
  slug: string,
  input: Input,
  state: { acquired: string | null; locked: string | null }
): 'acquire' | 'lock' {
  if (input !== 'touch') return 'lock';
  return state.acquired === slug || state.locked === slug ? 'lock' : 'acquire';
}

/** A press on a target: acquire or lock it, as `pressIntent` decides. */
export function press(slug: string, lock: (slug: string) => void) {
  if (pressIntent(slug, selection.input, selection) === 'acquire') acquire(slug);
  else lock(slug);
}

let commands = 0;
/** Fly the real swarm to this formation (from the tactical plot). */
export function commandSwarm(formation: P2[]) {
  selection.command = { id: ++commands, formation };
}

/** Designation for an object outside, from its entry's manifest order. */
export const designation = (order: number, object: string) =>
  `TGT-${String(order).padStart(2, '0')} · ${object.toUpperCase()}`;
