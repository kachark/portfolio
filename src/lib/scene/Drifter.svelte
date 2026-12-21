<script module lang="ts">
  import type { Curve, Vector3 } from 'three';

  export interface Path {
    /** Route through the scene, sampled by arc length. */
    curve: Curve<Vector3>;
    /** Seconds to travel it at normal speed. */
    duration: number;
    /** Tumble rates (rad/s) for drifting objects; ignored when `orient` is set. */
    spin: Vector3;
    /** Point the object's +X along its direction of travel (flying objects). */
    orient?: boolean;
    /** Uniform scale, e.g. to keep a distant flyer legible. Default 1. */
    scale?: number;
    /** Scale by depth instead of `scale` (an orbit that recedes and returns). */
    scaleAt?: (z: number) => number;
  }
</script>

<script lang="ts">
  // Moves one object along its path: drifting objects tumble slowly, flying
  // ones keep their nose along the direction of travel and bank into turns.
  // It never stops for the viewer: hovering acquires it and a press locks it
  // (select/selection.svelte.ts), and the reticle follows it as it goes.
  import { T, useTask } from '@threlte/core';
  import { useCursor, type IntersectionEvent } from '@threlte/extras';
  import type { Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { Group, Mesh, Quaternion, Vector3 as V3 } from 'three';
  import type { DriftingEntry } from '$lib/content/types';
  import { objects } from './objects/registry';
  import { acquire, press, unacquire } from './select/selection.svelte';
  import { track } from './select/track.svelte';

  let {
    entry,
    path,
    ondone,
    onselect,
    overlay
  }: {
    entry: DriftingEntry;
    path: Path;
    ondone: () => void;
    onselect: (slug: string) => void;
    /** Drawn beside the object, outside its transform (e.g. its orbit line). */
    overlay?: Snippet<[position: Vector3]>;
  } = $props();

  const spec = $derived(objects[entry.object]);
  const group = new Group();
  const body = new Group();
  /** Invisible hit target, a unit sphere scaled each frame (see HIT_PAD). */
  const hit = new Mesh();
  let progress = 0;
  let finished = false;
  /** Hit target radius over the object's own: moving things are hard to click. */
  const HIT_PAD = 1.6;
  /** Depth over which the hit target keeps a constant on-screen size. */
  const HIT_FAR = 12;
  /** Under reduced motion, objects cross the window at this fraction of their speed. */
  const CALM_PACE = 0.4;
  const cursor = useCursor();

  $effect(() => track(entry.slug, { root: group, body, radius: spec.radius }));

  const FORWARD = new V3(1, 0, 0);
  const tangent = new V3();
  const ahead = new V3();
  const heading = new Quaternion();
  const bank = new Quaternion();

  useTask((delta) => {
    const pace = prefersReducedMotion.current ? CALM_PACE : 1;
    progress = Math.min(1, progress + (delta * pace) / path.duration);
    path.curve.getPointAt(progress, group.position);

    if (path.orient) {
      path.curve.getTangentAt(progress, tangent);
      path.curve.getTangentAt(Math.min(1, progress + 0.02), ahead);
      heading.setFromUnitVectors(FORWARD, tangent);
      // Roll into the turn: sideways change of heading, seen from above.
      const turn = tangent.x * ahead.z - tangent.z * ahead.x;
      bank.setFromAxisAngle(FORWARD, Math.max(-0.6, Math.min(0.6, turn * 25)));
      group.quaternion.slerp(heading.multiply(bank), Math.min(1, delta * 4));
    } else {
      const tumble = (spec.spin ?? 1) * delta * pace;
      group.rotation.x += path.spin.x * tumble;
      group.rotation.y += path.spin.y * tumble;
      group.rotation.z += path.spin.z * tumble;
    }

    const scale = path.scaleAt?.(group.position.z) ?? path.scale ?? 1;
    group.scale.setScalar(scale);
    // Grow the target with distance so far-off flyers stay clickable.
    const reach = Math.max(1, -group.position.z / HIT_FAR) / scale;
    hit.scale.setScalar(spec.radius * HIT_PAD * reach);
    // Its pass is over, locked or not: the reticle shows where it went.
    if (progress >= 1 && !finished) {
      finished = true;
      ondone();
    }
  });

  function enter() {
    acquire(entry.slug);
    cursor.onPointerEnter();
  }
  function leave() {
    unacquire(entry.slug);
    cursor.onPointerLeave();
  }
</script>

{@render overlay?.(group.position)}
<T is={group}>
  <T is={body}><spec.component /></T>
  <T
    is={hit}
    onpointerenter={enter}
    onpointerleave={leave}
    onclick={(e: IntersectionEvent<MouseEvent>) => (
      e.stopPropagation(),
      press(entry.slug, onselect)
    )}
  >
    <T.SphereGeometry args={[1, 12, 8]} />
    <T.MeshBasicMaterial visible={false} />
  </T>
</T>
