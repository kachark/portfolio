<script lang="ts">
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { CanvasTexture, SRGBColorSpace } from 'three';
  import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
  import { cabin } from '$lib/theme/tokens';
  import { DESK_Y, SHELF_FRONT } from './layout';

  let { designation }: { designation: string } = $props();
  const display = document.createElement('canvas');
  display.width = 1024;
  display.height = 168;
  const screen = new CanvasTexture(display);
  screen.colorSpace = SRGBColorSpace;
  onDestroy(() => screen.dispose());

  $effect(() => {
    const planet = designation;
    const ctx = display.getContext('2d')!;
    function draw() {
      ctx.fillStyle = cabin.soot;
      ctx.fillRect(0, 0, display.width, display.height);
      ctx.fillStyle = cabin.sodium;
      ctx.shadowColor = cabin.sodium;
      ctx.shadowBlur = 8;
      ctx.font = 'bold 80px monospace';
      ctx.fillText(planet, 46, 112);
      ctx.fillText(new Date().toISOString().slice(11, 16), 544, 112);
      ctx.font = '46px monospace';
      ctx.fillText('UTC', 834, 112);
      ctx.shadowBlur = 0;
      ctx.fillStyle = cabin.seam;
      ctx.fillRect(466, 28, 4, 112);
      screen.needsUpdate = true;
    }
    draw();
    const timer = setInterval(draw, 1000);
    return () => clearInterval(timer);
  });

  const slope = 0.68;
  const shelfDepth = 0.66;
</script>

<T.Group position={[0, DESK_Y, SHELF_FRONT]}>
  <T.Mesh position={[0, -0.08, -shelfDepth / 2]}>
    <T is={RoundedBoxGeometry} args={[5, 0.16, shelfDepth, 2, 0.024]} />
    <T.MeshStandardMaterial color={cabin.umber} roughness={0.83} />
  </T.Mesh>
  <T.Mesh position={[0, -0.022, 0]}>
    <T is={RoundedBoxGeometry} args={[5, 0.046, 0.045, 2, 0.009]} />
    <T.MeshStandardMaterial color={cabin.walnut} />
  </T.Mesh>

  <!-- The lamp is tucked under a hood at the back of the shelf. -->
  <T.Group position={[0, -0.01, -0.54]}>
    <T.Mesh position.y={0.08}>
      <T is={RoundedBoxGeometry} args={[0.73, 0.16, 0.06, 2, 0.015]} />
      <T.MeshStandardMaterial color={cabin.umber} />
    </T.Mesh>
    <T.Mesh position={[0, 0.16, 0.045]}>
      <T is={RoundedBoxGeometry} args={[0.76, 0.04, 0.16, 2, 0.015]} />
      <T.MeshStandardMaterial color={cabin.gunmetal} metalness={0.55} />
    </T.Mesh>
    <T.Mesh position={[0, 0.13, 0.086]}>
      <T.BoxGeometry args={[0.68, 0.024, 0.05]} />
      <T.MeshBasicMaterial color={cabin.sodium} toneMapped={false} />
    </T.Mesh>
    <T.PointLight
      position={[-0.25, 0.35, 0.6]}
      color={cabin.sodium}
      intensity={0.24}
      distance={1.6}
    />
    <T.RectAreaLight
      args={[cabin.sodium, 8, 0.68, 0.06]}
      rotation.y={Math.PI}
      position={[0, 0.13, 0.12]}
    />
  </T.Group>

  <T.Group rotation.x={slope}>
    <T.Mesh position={[0, -0.105, 0.55]}>
      <T.BoxGeometry args={[5, 0.14, 1.16]} />
      <T.MeshStandardMaterial color={cabin.soot} />
    </T.Mesh>
    {#each [-2, -1, 0, 1, 2] as i (i)}
      <T.Mesh position={[i * 0.94, -0.035, 0.26]}>
        <T is={RoundedBoxGeometry} args={[0.928, 0.069, 0.49, 1, 0.021]} />
        <T.MeshStandardMaterial color={cabin.umber} roughness={0.64} metalness={0.3} />
      </T.Mesh>
    {/each}
    <T.Mesh position={[0, 0, 0.144]}>
      <T is={RoundedBoxGeometry} args={[0.67, 0.041, 0.148, 2, 0.015]} />
      <T.MeshStandardMaterial color={cabin.seam} metalness={0.55} />
    </T.Mesh>
    <T.Mesh position={[0, 0.021, 0.144]} rotation.x={-Math.PI / 2}>
      <T.PlaneGeometry args={[0.62, 0.102]} />
      <T.MeshBasicMaterial map={screen} toneMapped={false} />
    </T.Mesh>
    <T.Mesh position={[0.398, 0, 0.138]}>
      <T.SphereGeometry args={[0.022, 20, 12]} />
      <T.MeshBasicMaterial color={cabin.alert} toneMapped={false} />
    </T.Mesh>
    {#each [-1, 1] as side (side)}
      {#each [0, 1, 2, 3] as i (i)}
        <T.Mesh position={[side * (0.525 + i * 0.078), 0.01, 0.14]}>
          <T is={RoundedBoxGeometry} args={[0.062, 0.042, 0.079, 2, 0.009]} />
          <T.MeshStandardMaterial
            color={i === 1 ? cabin.seam : cabin.sodium}
            emissive={cabin.sodium}
            emissiveIntensity={i === 1 ? 0 : 0.45}
          />
        </T.Mesh>
      {/each}
      {#each [0, 1, 2, 3, 4, 5] as i (i)}
        <T.Mesh position={[side * 0.71, 0, 0.27 + i * 0.032]}>
          <T.BoxGeometry args={[0.32, 0.009, 0.014]} />
          <T.MeshStandardMaterial color={cabin.soot} />
        </T.Mesh>
      {/each}
    {/each}
  </T.Group>
</T.Group>
