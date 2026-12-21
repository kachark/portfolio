<script lang="ts">
  // The viewer's head: rests looking out and drifts a little with the pointer
  // for depth. It never moves for a lock (see CAMERA_IDLE).
  import { T, useTask, useThrelte } from '@threlte/core';
  import { prefersReducedMotion } from 'svelte/motion';
  import { PerspectiveCamera, Vector3 } from 'three';
  import { CAMERA_FOV, fovForAspect } from '../layout';
  import { CAMERA_IDLE } from './layout';

  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.05, 2000);
  const { size } = useThrelte();

  /** Head travel, scene units per unit of pointer offset from centre. */
  const SWAY = { x: 0.06, y: 0.04 };
  /** How quickly (1/s) the head follows the pointer. */
  const FOLLOW = 3.2;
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
    const reduced = prefersReducedMotion.current;
    const ease = reduced ? 1 : 1 - Math.exp(-dt * FOLLOW);
    const sway = reduced ? 0 : 1;
    want
      .copy(CAMERA_IDLE.position)
      .add(look.set(pointer.x * SWAY.x * sway, -pointer.y * SWAY.y * sway, 0));
    camera.position.lerp(want, ease);
    target.lerp(CAMERA_IDLE.target, ease);
    camera.lookAt(target);
  });
</script>

<svelte:window {onpointermove} />

<T is={camera} makeDefault />
