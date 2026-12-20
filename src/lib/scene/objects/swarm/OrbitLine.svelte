<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import {
    BufferGeometry,
    Line,
    LineDashedMaterial,
    Float32BufferAttribute,
    MathUtils,
    type Vector3
  } from 'three';
  import { untrack } from 'svelte';
  import type { SwarmOrbit } from './orbit';

  let { orbit, position, color }: { orbit: SwarmOrbit; position: Vector3; color: string } =
    $props();

  const SEGMENTS = 256;
  const END_FADE = 4;
  const FULL_OPACITY = 0.42;
  const CLEAR_RADIUS = 7;
  const FADE_SPAN = 1.75;
  // Drifter keys the line by orbit, so each pass owns its geometry.
  const curve = untrack(() => orbit);
  const orbitStart = curve.getPoint(0);
  const orbitEnd = curve.getPoint(1);
  const points = Array.from({ length: SEGMENTS + 1 }, (_, i) =>
    curve.pointAtAngle((i * 2 * Math.PI) / SEGMENTS)
  );
  const geometry = new BufferGeometry().setFromPoints(points);
  const colors = new Float32BufferAttribute(new Float32Array(points.length * 4).fill(1), 4);
  geometry.setAttribute('color', colors);
  const material = new LineDashedMaterial({
    vertexColors: true,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    dashSize: 0.42,
    gapSize: 0.25,
    opacity: 0
  });
  const line = new Line(geometry, material);
  line.computeLineDistances();
  $effect(() => {
    material.color.set(color);
  });
  useTask(() => {
    // Use chord distance so the fade stays attached when hover slows the path.
    const edge = Math.min(position.distanceTo(orbitStart), position.distanceTo(orbitEnd));
    material.opacity = FULL_OPACITY * MathUtils.smoothstep(edge, 0, END_FADE);
    points.forEach((point, i) => {
      colors.setW(
        i,
        1 - MathUtils.smoothstep(point.distanceTo(position), CLEAR_RADIUS, curve.radius * FADE_SPAN)
      );
    });
    colors.needsUpdate = true;
  });
  onDestroy(() => {
    geometry.dispose();
    material.dispose();
  });
</script>

<T is={line} />
