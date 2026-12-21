<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { onDestroy } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { Vector3 } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import { selection } from '../select/selection.svelte';
  import { createPoodle } from './poodle';
  import { inScan } from '../select/context';

  // No LOST CARGO tag on the poodle's hologram in the arm's scan.
  const scanned = inScan();

  const { camera, renderer } = useThrelte();
  const { suit, head, legs, dispose } = createPoodle();
  onDestroy(dispose);
  const projected = new Vector3();
  let cursor: { x: number; y: number } | null = null;
  function track(e: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    cursor = {
      x: (2 * (e.clientX - rect.left)) / rect.width - 1,
      y: 1 - (2 * (e.clientY - rect.top)) / rect.height
    };
  }
  let t = 0;
  useTask((delta) => {
    t += delta;
    const slow = prefersReducedMotion.current;
    const time = slow ? t * 0.32 : t;
    let yaw = 0.5 * Math.tanh(2.6 * Math.sin(time * 1.18)) + 0.15 * Math.sin(time * 2);
    let pitch = 0.13 * Math.cos(time * 1.7) - 0.08;
    if (cursor) {
      head.getWorldPosition(projected).project(camera.current);
      yaw = 0.84 * Math.tanh((cursor.x - projected.x) * 2.2);
      pitch = -0.48 * Math.tanh((cursor.y - projected.y) * 1.6);
    }
    const ease = 1 - Math.exp(-delta * (slow ? 1.2 : 5));
    head.rotation.x += (pitch - head.rotation.x) * ease;
    head.rotation.y += (yaw - head.rotation.y) * ease;
    head.rotation.z += (0.21 * Math.sin(time * 1.53) - head.rotation.z) * ease;
    const burst = slow ? 0 : Math.max(0, Math.sin(t * 0.91)) ** 3;
    for (const { joint, side, front } of legs) {
      const kick = side * burst * Math.sin(t * 8 + (front ? 0 : 2));
      joint.rotation.z = side * ((front ? 0.84 : 0.245) + 0.15 * kick);
      joint.rotation.x = (front ? -0.65 : -0.22) + 0.35 * kick + 0.14 * side;
    }
  });
</script>

<svelte:window
  onpointermove={track}
  onpointerout={(e) => {
    if (!e.relatedTarget) cursor = null;
  }}
  onblur={() => (cursor = null)}
  onpointerup={(e) => {
    if (e.pointerType === 'touch') cursor = null;
  }}
/>
<T is={suit} />
<!-- Hidden while targeted: the reticle's tag says who it is. -->
{#if selection.acquired !== 'poodle' && selection.locked !== 'poodle' && !scanned}
  <HTML center position={[0, 0.985, 0]} pointerEvents="none">
    <span style:--signal={cabin.signal}>! LOST CARGO</span>
  </HTML>
{/if}

<style>
  span {
    display: block;
    white-space: nowrap;
    color: var(--signal);
    font: 11px var(--font-mono);
    letter-spacing: 0.09em;
    padding: 5px 10px;
    position: relative;
    background: currentColor;
    --cut: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
    clip-path: var(--cut);
    animation: blink 2.4s infinite;
  }
  span::before {
    content: '';
    position: absolute;
    inset: 1px;
    background: #130e0af5;
    clip-path: var(--cut);
    z-index: -1;
  }

  @keyframes blink {
    0%,
    72%,
    92%,
    100% {
      opacity: 1;
    }
    82% {
      opacity: 0.25;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
    }
  }
</style>
