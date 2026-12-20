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
  import { orbitStart, orbitEnd, orbitPoint, ORBIT_RADIUS } from './orbit';

  let { position, color }: { position: Vector3; color: string } = $props();

  const points = Array.from({ length: 257 }, (_, i) => orbitPoint((i * Math.PI) / 128));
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
    material.opacity = 0.42 * MathUtils.smoothstep(edge, 0, 4);
    points.forEach((point, i) => {
      colors.setW(i, 1 - MathUtils.smoothstep(point.distanceTo(position), 7, ORBIT_RADIUS * 1.75));
    });
    colors.needsUpdate = true;
  });
  onDestroy(() => {
    geometry.dispose();
    material.dispose();
  });
</script>

<T is={line} />
