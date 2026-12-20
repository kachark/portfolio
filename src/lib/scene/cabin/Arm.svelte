<script lang="ts">
  // PLACEHOLDER robotic arm (to be replaced by the arm work).
  //
  // Contract:
  // - props: `open` (boolean), `children` (the panel's screen content, a
  //   Snippet rendered as HTML on the screen), `onsettled?` (called with the
  //   new state when a swing finishes).
  // - The arm's base is fixed at ARM_BASE. Stowed, the panel folds against the
  //   right of the window frame; open, it holds the panel at PANEL_OPEN, screen
  //   facing the camera's CAMERA_PANEL pose, screen size PANEL_SIZE.
  // - It owns its own animation (swing out ~0.9 s, back ~0.7 s, eased), and
  //   must render the screen content only once open enough to read.
  import { T, useTask } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { Euler, Group, Quaternion, Vector3 } from 'three';
  import type { Snippet } from 'svelte';
  import { ARM_BASE, PANEL_OPEN, PANEL_SIZE, SCREEN_SCALE } from './layout';

  let {
    open,
    children,
    onsettled
  }: { open: boolean; children?: Snippet; onsettled?: (open: boolean) => void } = $props();

  const stowed = {
    position: ARM_BASE.clone().add(new Vector3(-0.05, 0.25, 0.1)),
    quaternion: new Quaternion().setFromEuler(new Euler(0, -1.45, 0))
  };
  const openQ = new Quaternion().setFromEuler(PANEL_OPEN.rotation);

  let k = $state(0); // 0 stowed … 1 open
  const panel = new Group();
  let last = false;

  useTask((dt) => {
    const goal = open ? 1 : 0;
    k += Math.sign(goal - k) * Math.min(Math.abs(goal - k), dt / (open ? 0.9 : 0.7));
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    panel.position.lerpVectors(stowed.position, PANEL_OPEN.position, e);
    panel.quaternion.slerpQuaternions(stowed.quaternion, openQ, e);
    if ((k === goal) !== last && k === goal) onsettled?.(open);
    last = k === goal;
  });
</script>

<T is={panel}>
  <!-- Panel body -->
  <T.Mesh position.z={-0.03}>
    <T.BoxGeometry args={[PANEL_SIZE[0] + 0.08, PANEL_SIZE[1] + 0.08, 0.05]} />
    <T.MeshStandardMaterial color="#1e2229" roughness={0.45} metalness={0.7} />
  </T.Mesh>
  {#if k > 0.85 && children}
    <HTML transform scale={SCREEN_SCALE} position.z={0.001} pointerEvents="auto">
      {@render children()}
    </HTML>
  {/if}
</T>
