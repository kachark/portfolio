/**
 * Targets the reticle can follow, and where they are on screen.
 *
 * Anything selectable (a drifter outside, a polaroid, the figurine) registers
 * its moving root and its model under its entry's slug while it exists. The
 * Tracker (inside the canvas) projects the acquired and locked targets each
 * frame into `fixes`; the Reticle (page DOM, over the canvas) draws them. A
 * target that is not registered (not outside right now) still has a fix,
 * with `present: false`, so the reticle can say where it went.
 */
import type { Object3D } from 'three';
import type { Point, Rect } from './screen';

export interface Trackable {
  /** The moving root: its origin is the target's position. */
  root: Object3D;
  /** The model inside it, measured for a tight box. */
  body: Object3D;
  /** The model's radius, for a fallback box before it has geometry. */
  radius: number;
  /** Aboard (a cabin item): always in view, so no edge marker and no range. */
  aboard?: boolean;
}

// Read every frame by the Tracker, never by markup: deliberately not reactive.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const targets = new Map<string, Trackable>();

/**
 * Register a target while it exists; returns the unregister function (use it
 * as an effect's teardown). A later registration under the same slug (e.g.
 * the polaroid last pointed at) replaces the earlier one.
 */
export function track(slug: string, target: Trackable): () => void {
  targets.set(slug, target);
  return () => {
    if (targets.get(slug) === target) targets.delete(slug);
  };
}

export const trackable = (slug: string) => targets.get(slug);

/** Slugs of registered targets outside the window (for the first-visit hint). */
export const outside = () =>
  [...targets].filter(([, t]) => !t.aboard).map(([slug, t]) => ({ slug, target: t }));

export interface Fix {
  slug: string;
  /** Registered right now (outside, or aboard). */
  present: boolean;
  aboard: boolean;
  /** The target's origin on screen, px; null if it was never seen. */
  centre: Point | null;
  /** Behind the viewer (its projection is mirrored). */
  behind: boolean;
  /** The model's padded screen box, px. */
  box: Rect;
  /** Distance from the viewer, km (scene units), in tenths. */
  range: number;
}

export const fixes = $state<{
  acquired: Fix | null;
  locked: Fix | null;
  /** The first target outside seen well inside the window (for the first-visit hint). */
  sighted: string | null;
}>({
  acquired: null,
  locked: null,
  sighted: null
});
