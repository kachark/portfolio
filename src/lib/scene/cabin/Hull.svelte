<script module lang="ts">
  import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

  // One-time global setup for the window's area light.
  RectAreaLightUniformsLib.init();
</script>

<script lang="ts">
  // The bulkhead with its oversized window, and the commander's desk.
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { BackSide, ExtrudeGeometry, Path, Shape } from 'three';
  import { cabin } from '$lib/theme/tokens';
  import {
    DESK_BACK_Z,
    DESK_FRONT_Z,
    DESK_HALF_WIDTH,
    DESK_Y,
    WINDOW_CENTER,
    WINDOW_DEPTH,
    WINDOW_RADIUS
  } from './layout';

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

  // Desk top: straight back edge at the glass, front edge bowing toward us.
  const desk = new Shape();
  const w = DESK_HALF_WIDTH;
  const back = -DESK_BACK_Z; // shape y = -z
  const front = -DESK_FRONT_Z;
  desk.moveTo(-w, back);
  desk.lineTo(w, back);
  desk.lineTo(w, front + 0.75);
  desk.quadraticCurveTo(0, front - 0.75, -w, front + 0.75);
  desk.closePath();
  const deskGeometry = new ExtrudeGeometry(desk, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 64
  });
  onDestroy(() => {
    wallGeometry.dispose();
    deskGeometry.dispose();
  });
</script>

<!-- Bulkhead plate, its face at the glass plane: soot-dark painted metal (DL-06).
     Low metalness keeps the cold sky out of its reflections, as on the arm. -->
<T.Mesh geometry={wallGeometry} position={[0, 0, WINDOW_CENTER.z - 0.05]}>
  <T.MeshStandardMaterial color={cabin.soot} roughness={0.78} metalness={0.25} />
</T.Mesh>

<!-- The window's rim: a walnut-dark machined lip on the cabin side, catching
     the lamp, and a short umber tunnel through the hull. -->
<T.Mesh position={[WINDOW_CENTER.x, WINDOW_CENTER.y, WINDOW_CENTER.z + 0.02]}>
  <T.TorusGeometry args={[WINDOW_RADIUS + 0.04, 0.07, 24, 160]} />
  <T.MeshStandardMaterial color={cabin.walnut} roughness={0.46} metalness={0.4} />
</T.Mesh>
<T.Mesh
  position={[WINDOW_CENTER.x, WINDOW_CENTER.y, WINDOW_CENTER.z - WINDOW_DEPTH / 2]}
  rotation.x={Math.PI / 2}
>
  <T.CylinderGeometry args={[WINDOW_RADIUS, WINDOW_RADIUS, WINDOW_DEPTH, 160, 1, true]} />
  <T.MeshStandardMaterial color={cabin.umber} roughness={0.66} metalness={0.35} side={BackSide} />
</T.Mesh>

<!-- Desk: dark composite top on a recessed body. -->
<T.Mesh geometry={deskGeometry} rotation.x={-Math.PI / 2} position={[0, DESK_Y - 0.06, 0]}>
  <T.MeshStandardMaterial color="#121418" roughness={0.95} metalness={0.1} envMapIntensity={0.2} />
</T.Mesh>

<!-- Light through the glass: the planet's glow falling into the cabin. -->
<T.RectAreaLight
  args={[atmosphere, 0.7, WINDOW_RADIUS * 1.6, WINDOW_RADIUS * 1.6]}
  position={[WINDOW_CENTER.x, WINDOW_CENTER.y - 0.4, WINDOW_CENTER.z + 0.05]}
  oncreate={(light) => light.lookAt(0, DESK_Y, 0)}
/>
<!-- A sodium work lamp off to the left, above the desk. -->
<T.PointLight
  position={[-2.2, 0.4, -1.1]}
  color={cabin.sodium}
  intensity={1.6}
  distance={4}
  decay={2}
/>
