<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import { useCursor, type IntersectionEvent } from '@threlte/extras';
  import { onDestroy } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { CanvasTexture, Group, Shape, SRGBColorSpace } from 'three';
  import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
  import portrait from '$lib/assets/crew/koray.webp';
  import { getEntry } from '$lib/content';
  import { cabin } from '$lib/theme/tokens';
  import { acquire, press, selection, unacquire } from '../select/selection.svelte';
  import { track } from '../select/track.svelte';
  import { rng } from '../planet/params';
  import { BADGE_DROP, BADGE_HEIGHT, BADGE_PIVOT, BADGE_WIDTH, DESK_Y } from './layout';

  let { onselect, armOpen }: { onselect: (slug: string) => void; armOpen: boolean } = $props();
  const { entry } = getEntry('about')!;
  const cursor = useCursor();
  // A target like the polaroids: hover acquires, a press locks (see select/).
  const hovered = $derived(selection.acquired === entry.slug);
  function enter() {
    acquire(entry.slug);
    cursor.onPointerEnter();
  }
  function leave() {
    unacquire(entry.slug);
    cursor.onPointerLeave();
  }
  function select(event: IntersectionEvent<MouseEvent>) {
    event.stopPropagation();
    if (!prefersReducedMotion.current) velocity = Math.min(velocity + 1.45, 1.8);
    press(entry.slug, onselect);
  }
  const card = new Group();
  $effect(() =>
    track(entry.slug, { root: card, body: card, radius: BADGE_HEIGHT / 2, aboard: true })
  );

  // Print once at four times the projected size. Leave the name visible
  // even while the local portrait decodes.
  const paper = document.createElement('canvas');
  paper.width = 620;
  paper.height = 800;
  const print = new CanvasTexture(paper);
  print.colorSpace = SRGBColorSpace;
  print.anisotropy = 4;
  const photo = new Image();
  function draw(image?: HTMLImageElement) {
    const ctx = paper.getContext('2d')!;
    ctx.fillStyle = cabin.parchment;
    ctx.fillRect(0, 0, 620, 800);
    ctx.fillStyle = cabin.umber;
    ctx.fillRect(0, 0, 620, 100);
    ctx.fillStyle = cabin.signal;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const x = 26 + i * 27;
      ctx.moveTo(x, 73);
      ctx.lineTo(x + 22, 23);
      ctx.lineTo(x + 40, 23);
      ctx.lineTo(x + 18, 73);
      ctx.fill();
    }
    ctx.fillStyle = cabin.parchment;
    ctx.font = 'bold 42px monospace';
    ctx.fillText('CREW · CMDR · 001', 138, 65, 457);
    ctx.fillStyle = cabin.ash;
    ctx.fillRect(24, 120, 450, 422);
    if (image) ctx.drawImage(image, 0, 12, image.naturalWidth, 450, 24, 120, 450, 422);
    ctx.fillStyle = cabin.soot;
    ctx.font = 'bold 73px sans-serif';
    ctx.fillText(entry.summary.toUpperCase(), 24, 630, 572);
    ctx.font = 'bold 58px monospace';
    ctx.fillText(entry.role?.toUpperCase() ?? '', 26, 704, 565);
    ctx.fillStyle = cabin.signal;
    ctx.fillRect(0, 750, 620, 50);
    const random = rng(17);
    ctx.fillStyle = cabin.umber;
    for (let y = 120; y < 540; y += 10) ctx.fillRect(499, y, 96, 2 + random() * 6);
    ctx.globalAlpha = 0.2;
    for (let i = 0; i < 800; i++) {
      const x = random() < 0.5 ? random() * 14 : 620 - random() * 14;
      ctx.fillRect(x, random() * 800, random() * 4, random() * 10);
    }
    ctx.globalAlpha = 1;
    print.needsUpdate = true;
  }
  draw();
  photo.onload = () => draw(photo);
  photo.src = portrait;
  onDestroy(() => {
    photo.onload = null;
    print.dispose();
  });

  const halfW = BADGE_WIDTH / 2 + 0.014;
  const halfH = BADGE_HEIGHT / 2 + 0.014;
  const cut = 0.026;
  const holder = new Shape();
  holder
    .moveTo(-halfW + cut, halfH)
    .lineTo(halfW - cut, halfH)
    .lineTo(halfW, halfH - cut)
    .lineTo(halfW, -halfH + cut)
    .lineTo(halfW - cut, -halfH)
    .lineTo(-halfW + cut, -halfH)
    .lineTo(-halfW, -halfH + cut)
    .lineTo(-halfW, halfH - cut)
    .closePath();
  const postHeight = BADGE_PIVOT.y - DESK_Y;
  const postDepth = 0.46;
  const hookReach = 0.21;
  const length = BADGE_DROP + BADGE_HEIGHT / 2;
  const weave = document.createElement('canvas');
  weave.width = 32;
  weave.height = 192;
  const thread = weave.getContext('2d')!;
  thread.fillStyle = cabin.signal;
  thread.fillRect(0, 0, 32, 192);
  thread.fillStyle = cabin.umber;
  thread.globalAlpha = 0.42;
  for (let y = 0; y < 192; y += 4) {
    thread.fillRect(0, y, 32, 1);
    thread.fillRect(2, y, 2, 3);
    thread.fillRect(28, y, 2, 3);
  }
  const fabric = new CanvasTexture(weave);
  fabric.colorSpace = SRGBColorSpace;
  onDestroy(() => fabric.dispose());

  const swing = new Group();
  const { camera } = useThrelte();
  let angle = 0;
  let velocity = 0;
  let previousX = camera.current.position.x;
  let previousOpen: boolean | undefined;

  // Damped pendulum with impulses from cabin movement. Substep long frames
  // so a slow GPU or a background tab cannot fling the card past its mount.
  useTask((dt) => {
    const x = camera.current.position.x;
    if (prefersReducedMotion.current) {
      angle = velocity = 0;
    } else {
      velocity -= (x - previousX) * 4;
      if (previousOpen !== undefined && armOpen !== previousOpen)
        velocity += armOpen ? 0.56 : -0.56;
      const elapsed = Math.min(dt, 0.1);
      const steps = Math.max(1, Math.ceil(elapsed * 120));
      const step = elapsed / steps;
      for (let i = 0; i < steps; i++) {
        velocity -= ((9.81 / length) * Math.sin(angle) + 2.3 * velocity) * step;
        angle += velocity * step;
      }
    }
    previousX = x;
    previousOpen = armOpen;
    swing.rotation.z = angle;
  });
</script>

<T.Group position={BADGE_PIVOT.toArray()} rotation.y={-0.5}>
  <!-- The post is behind the strap, returning to the dash shelf. -->
  <T.Mesh position={[hookReach, -postHeight, -postDepth]}>
    <T.CylinderGeometry args={[0.046, 0.065, 0.05, 24]} />
    <T.MeshStandardMaterial color={cabin.brass} metalness={0.72} />
  </T.Mesh>
  <T.Mesh position={[hookReach, -postHeight / 2, -postDepth]}>
    <T.CylinderGeometry args={[0.015, 0.022, postHeight, 16]} />
    <T.MeshStandardMaterial color={cabin.gunmetal} metalness={0.72} />
  </T.Mesh>
  <T.Mesh position={[hookReach / 2, 0, -postDepth]} rotation.z={Math.PI / 2}>
    <T.CylinderGeometry args={[0.015, 0.015, hookReach, 16]} />
    <T.MeshStandardMaterial color={cabin.gunmetal} metalness={0.72} />
  </T.Mesh>
  <T.Mesh position={[hookReach, 0, -postDepth]}>
    <T.SphereGeometry args={[0.022, 16, 12]} />
    <T.MeshStandardMaterial color={cabin.brass} metalness={0.65} />
  </T.Mesh>
  <T.Mesh position.z={-postDepth / 2} rotation.x={Math.PI / 2}>
    <T.CylinderGeometry args={[0.016, 0.016, postDepth + 0.05, 16]} />
    <T.MeshStandardMaterial color={cabin.brass} metalness={0.62} />
  </T.Mesh>
  <T.Mesh position.z={0.03}>
    <T.SphereGeometry args={[0.024, 20, 12]} />
    <T.MeshStandardMaterial color={cabin.brass} metalness={0.65} />
  </T.Mesh>
  <T is={swing}>
    {#each [-1, 1] as side (side)}
      <T.Group rotation.z={side * 0.1}>
        <T.Mesh position.y={-BADGE_DROP / 2}>
          <T is={RoundedBoxGeometry} args={[0.032, BADGE_DROP, 0.009, 2, 0.004]} />
          <T.MeshStandardMaterial map={fabric} bumpMap={fabric} bumpScale={0.0005} roughness={1} />
        </T.Mesh>
        <T.Mesh position={[0, -BADGE_DROP / 2, 0.005]}>
          <T.BoxGeometry args={[0.006, BADGE_DROP, 0.001]} />
          <T.MeshStandardMaterial color={cabin.umber} />
        </T.Mesh>
      </T.Group>
    {/each}
    <T
      is={card}
      position.y={-length}
      onpointerenter={enter}
      onpointerleave={leave}
      onclick={select}
    >
      <T.Mesh position.z={-0.014}>
        <T.ExtrudeGeometry
          args={[
            holder,
            { depth: 0.02, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }
          ]}
        />
        <T.MeshStandardMaterial
          color={hovered ? cabin.sodium : cabin.gunmetal}
          metalness={0.55}
          roughness={0.45}
          emissive={cabin.sodium}
          emissiveIntensity={hovered ? 0.8 : 0}
        />
      </T.Mesh>
      <T.Mesh position.z={0.011}>
        <T.PlaneGeometry args={[BADGE_WIDTH, BADGE_HEIGHT]} />
        <T.MeshBasicMaterial map={print} />
      </T.Mesh>
      <T.Mesh position={[0, halfH + 0.007, 0.01]}>
        <T is={RoundedBoxGeometry} args={[0.082, 0.038, 0.032, 2, 0.007]} />
        <T.MeshStandardMaterial color={cabin.brass} metalness={0.68} />
      </T.Mesh>
    </T>
  </T>
</T.Group>
