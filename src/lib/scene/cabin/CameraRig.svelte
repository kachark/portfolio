<script lang="ts">
  // The viewer's head: rests looking out, settles toward the arm's scan when an
  // entry is selected, and drifts a little with the pointer for depth.
  import { T, useTask, useThrelte } from '@threlte/core';
  import { prefersReducedMotion } from 'svelte/motion';
  import { PerspectiveCamera, Vector3 } from 'three';
  import { CAMERA_FOV, fovForAspect } from '../layout';
  import { CAMERA_IDLE, CAMERA_SCAN } from './layout';

  let { focused }: { focused: boolean } = $props();

  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.05, 2000);
  const { size } = useThrelte();

  const target = CAMERA_IDLE.target.clone();
  const pointer = { x: 0, y: 0 };
  const want = new Vector3();
  const look = new Vector3();

  function onpointermove(e: PointerEvent) {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }

  useTask((dt) => {
    // Keep the cabin's horizontal span in view on narrow windows.
    const { width, height } = size.current;
    const fov = fovForAspect(width / Math.max(1, height));
    if (Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const pose = focused ? CAMERA_SCAN : CAMERA_IDLE;
    const reduced = prefersReducedMotion.current;
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    const sway = reduced || focused ? 0 : 1;
    want.copy(pose.position).add(look.set(pointer.x * 0.06 * sway, -pointer.y * 0.04 * sway, 0));
    camera.position.lerp(want, ease);
    target.lerp(pose.target, ease);
    camera.lookAt(target);
  });
</script>

<svelte:window {onpointermove} />

<T is={camera} makeDefault />
