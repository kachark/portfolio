<script module lang="ts">
  import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

  // One-time global setup for the window's area light.
  RectAreaLightUniformsLib.init();
</script>

<script lang="ts">
  // The bulkhead with its oversized window, and the light through its glass.
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { BackSide, ExtrudeGeometry, Path, Shape } from 'three';
  import { DESK_Y, WINDOW_CENTER, WINDOW_DEPTH, WINDOW_RADIUS } from './layout';

  let { atmosphere = '#7fb2ff' }: { atmosphere?: string } = $props();

  // Bulkhead: a wide plate with a round hole for the glass.
  const wall = new Shape();
  wall.moveTo(-12, -8).lineTo(12, -8).lineTo(12, 8).lineTo(-12, 8).closePath();
  const hole = new Path();
  hole.absarc(WINDOW_CENTER.x, WINDOW_CENTER.y, WINDOW_RADIUS, 0, Math.PI * 2, true);
  wall.holes.push(hole);
  const wallGeometry = new ExtrudeGeometry(wall, {
    depth: 0.05,
    bevelEnabled: false,
    curveSegments: 96
  });

  onDestroy(() => wallGeometry.dispose());
</script>

<!-- Bulkhead plate, its face at the glass plane. -->
<T.Mesh geometry={wallGeometry} position={[0, 0, WINDOW_CENTER.z - 0.05]}>
  <T.MeshStandardMaterial color="#16191f" roughness={0.72} metalness={0.45} />
</T.Mesh>

<!-- The window's rim: a lip on the cabin side and a short tunnel through the hull. -->
<T.Mesh position={[WINDOW_CENTER.x, WINDOW_CENTER.y, WINDOW_CENTER.z + 0.02]}>
  <T.TorusGeometry args={[WINDOW_RADIUS + 0.04, 0.07, 24, 160]} />
  <T.MeshStandardMaterial color="#2a2f37" roughness={0.38} metalness={0.8} />
</T.Mesh>
<T.Mesh
  position={[WINDOW_CENTER.x, WINDOW_CENTER.y, WINDOW_CENTER.z - WINDOW_DEPTH / 2]}
  rotation.x={Math.PI / 2}
>
  <T.CylinderGeometry args={[WINDOW_RADIUS, WINDOW_RADIUS, WINDOW_DEPTH, 160, 1, true]} />
  <T.MeshStandardMaterial color="#1b1f26" roughness={0.6} metalness={0.6} side={BackSide} />
</T.Mesh>

<!-- Light through the glass: the planet's glow falling into the cabin. -->
<T.RectAreaLight
  args={[atmosphere, 0.7, WINDOW_RADIUS * 1.6, WINDOW_RADIUS * 1.6]}
  position={[WINDOW_CENTER.x, WINDOW_CENTER.y - 0.4, WINDOW_CENTER.z + 0.05]}
  oncreate={(light) => light.lookAt(0, DESK_Y, 0)}
/>
