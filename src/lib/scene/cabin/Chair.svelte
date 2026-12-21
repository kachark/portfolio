<script lang="ts">
  import { T } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { CanvasTexture, SRGBColorSpace } from 'three';
  import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
  import { cabin } from '$lib/theme/tokens';
  import { rng } from '../planet/params';
  import { REST_X, REST_Y, REST_Z } from './layout';

  // A single hide cut into two pads. The bevel wraps the worn perimeter
  // around the edge, with twin rows of saddle stitch just inside it.
  function hide() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    const random = rng(39);
    ctx.fillStyle = cabin.cognac;
    ctx.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 38000; i++) {
      const x = random() * 512,
        y = random() * 1024;
      const edge = Math.min(x, 512 - x, y, 1024 - y);
      ctx.globalAlpha = random() * (edge < 47 ? 0.37 : 0.17);
      ctx.fillStyle = random() < 0.5 ? cabin.umber : cabin.brass;
      ctx.fillRect(x, y, random() * 5, random() * 8);
    }
    // Compression folds taper away from the edges.
    for (let i = 0; i < 54; i++) {
      const x = i % 2 ? 0 : 512,
        y = random() * 1024;
      const end = x + (256 - x) * random(),
        bend = random() * 90 - 45;
      for (const offset of [0, 4]) {
        ctx.beginPath();
        ctx.moveTo(x, y + offset);
        ctx.quadraticCurveTo((x + end) / 2, y + bend + offset, end, y + bend * 1.7);
        ctx.lineWidth = 3;
        ctx.globalAlpha = offset ? 0.18 : 0.42;
        ctx.strokeStyle = offset ? cabin.brass : cabin.umber;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.85;
    for (const inset of [56, 68]) {
      ctx.beginPath();
      ctx.roundRect(inset, inset, 512 - 2 * inset, 1024 - 2 * inset, 38);
      ctx.strokeStyle = cabin.walnut;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.setLineDash([12, 7]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = cabin.brass;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  const leather = hide();
  onDestroy(() => leather.dispose());
</script>

{#each [-1, 1] as side (side)}
  <T.Group position={[side * REST_X, REST_Y, REST_Z]} rotation.y={-side * 0.13}>
    <T.Mesh position={[0, -0.105, 0.5]}>
      <T is={RoundedBoxGeometry} args={[0.4, 0.19, 1.4, 3, 0.065]} />
      <T.MeshStandardMaterial color={cabin.umber} roughness={0.82} />
    </T.Mesh>
    <T.Mesh position.y={-0.024}>
      <T is={RoundedBoxGeometry} args={[0.364, 0.048, 0.43, 2, 0.023]} />
      <T.MeshStandardMaterial color={cabin.gunmetal} metalness={0.62} roughness={0.42} />
    </T.Mesh>
    {#each [-0.145, 0.145] as x (x)}
      {#each [-0.143, 0.143] as z (z)}
        <T.Mesh position={[x, 0, z]}>
          <T.CylinderGeometry args={[0.011, 0.015, 0.009, 8]} />
          <T.MeshStandardMaterial color={cabin.brass} metalness={0.65} />
        </T.Mesh>
      {/each}
    {/each}
    <T.Mesh position={[0, -0.008, 0.74]}>
      <T is={RoundedBoxGeometry} args={[0.385, 0.106, 1, 5, 0.05]} />
      <T.MeshStandardMaterial
        map={leather}
        bumpMap={leather}
        bumpScale={0.0015}
        roughness={0.96}
        envMapIntensity={0.18}
      />
    </T.Mesh>
    {#if side < 0}
      <T.Mesh rotation.x={Math.PI / 2} position.y={0.003}>
        <T.TorusGeometry args={[0.122, 0.009, 10, 64]} />
        <T.MeshStandardMaterial color={cabin.brass} metalness={0.75} roughness={0.35} />
      </T.Mesh>
    {:else}
      <T.Mesh position={[0.05, 0, 0]}>
        <T is={RoundedBoxGeometry} args={[0.075, 0.016, 0.26, 2, 0.008]} />
        <T.MeshStandardMaterial color={cabin.soot} />
      </T.Mesh>
      <T.Group position={[0.05, 0, -0.02]} rotation.x={-0.34}>
        <T.Mesh position.y={0.085}>
          <T.CylinderGeometry args={[0.014, 0.022, 0.17, 16]} />
          <T.MeshStandardMaterial color={cabin.brass} metalness={0.7} />
        </T.Mesh>
        <T.Group position.y={0.17} rotation.z={Math.PI / 2}>
          <T.Mesh>
            <T.CylinderGeometry args={[0.041, 0.041, 0.145, 32]} />
            <T.MeshStandardMaterial color={cabin.umber} />
          </T.Mesh>
          {#each [-0.065, 0.065] as y (y)}
            <T.Mesh position.y={y}>
              <T.CylinderGeometry args={[0.042, 0.042, 0.017, 32]} />
              <T.MeshStandardMaterial color={cabin.brass} metalness={0.6} />
            </T.Mesh>
          {/each}
        </T.Group>
      </T.Group>
      {#each [-0.09, 0, 0.09] as z (z)}
        <T.Mesh position={[-0.084, 0.012, z]}>
          <T is={RoundedBoxGeometry} args={[0.076, 0.033, 0.059, 2, 0.008]} />
          <T.MeshStandardMaterial
            color={cabin.sodium}
            emissive={cabin.sodium}
            emissiveIntensity={z === 0 ? 0.9 : 0.25}
          />
        </T.Mesh>
      {/each}
    {/if}
  </T.Group>
{/each}
