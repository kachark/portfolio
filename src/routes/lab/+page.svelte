<script lang="ts">
  // /lab?object=satellite | /lab?planet=1234 | /lab?item=mug|bobblehead|figurine|polaroid|arm
  // Inspect one object (orbit controls, real scene lights) or the planet.
  import { Canvas, T } from '@threlte/core';
  import { OrbitControls, Stars } from '@threlte/extras';
  import { ACESFilmicToneMapping } from 'three';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { ObjectId } from '$lib/content/types';
  import Lights from '$lib/scene/Lights.svelte';
  import { objects } from '$lib/scene/objects/registry';
  import Planet from '$lib/scene/planet/Planet.svelte';
  import { planetFromSeed } from '$lib/scene/planet/params';
  import Arm from '$lib/scene/cabin/Arm.svelte';
  import Bobblehead from '$lib/scene/cabin/Bobblehead.svelte';
  import Figurine from '$lib/scene/cabin/Figurine.svelte';
  import Mug from '$lib/scene/cabin/Mug.svelte';
  import Polaroid from '$lib/scene/cabin/Polaroid.svelte';
  import { ARM_BASE, FIGURINE_HEIGHT } from '$lib/scene/cabin/layout';

  const objectId = $derived(page.url.searchParams.get('object') as ObjectId | null);
  const planetSeed = $derived(Number(page.url.searchParams.get('planet')) || 0);
  const planet = $derived(planetFromSeed(planetSeed || 1));
  const spec = $derived(objectId ? objects[objectId] : undefined);
  const item = $derived(page.url.searchParams.get('item'));
  let armOpen = $state(false);
</script>

<div class="lab">
  <nav class="label">
    {#each Object.keys(objects) as id (id)}<a href="{resolve('/lab')}?object={id}">{id}</a>{/each}
    {#each ['mug', 'bobblehead', 'figurine', 'polaroid', 'arm'] as id (id)}<a href="{resolve('/lab')}?item={id}">
        {id}
      </a>{/each}
    {#if item === 'arm'}<button onclick={() => (armOpen = !armOpen)}>toggle arm</button>{/if}
    <a href="{resolve('/lab')}?planet={Math.ceil(Math.random() * 1e6)}">random planet</a>
    <span>{planetSeed ? `${planet.designation} · ${planet.kind} · seed ${planetSeed}` : ''}</span>
  </nav>
  <Canvas toneMapping={ACESFilmicToneMapping}>
    <T.PerspectiveCamera makeDefault fov={40} position={planetSeed ? [0, 0, 0.01] : [0, 0.6, 5]}>
      <OrbitControls enableDamping />
    </T.PerspectiveCamera>
    <Lights atmosphere={planet.atmosphere} />
    <Stars radius={400} depth={200} count={2000} factor={6} saturation={0} fade />
    {#if planetSeed}<Planet params={planet} />{/if}
    {#if spec}<spec.component />{/if}
    {#if item === 'mug'}
      <T.Group scale={6} position.y={-1.28} rotation.y={-0.22}>
        <Mug />
      </T.Group>
    {/if}
    {#if item === 'bobblehead'}
      <T.Group scale={2.46 / FIGURINE_HEIGHT} position.y={-1.39}>
        <Bobblehead standalone />
      </T.Group>
    {/if}
    {#if item === 'figurine'}<Figurine />{/if}
    {#if item === 'polaroid'}<Polaroid label="Boston" />{/if}
    {#if item === 'arm'}
      <T.Group position={ARM_BASE.clone().negate().toArray()}><Arm open={armOpen} /></T.Group>
    {/if}
  </Canvas>
</div>

<style>
  .lab {
    position: fixed;
    inset: 0;
    background: #000;
  }
  nav {
    position: absolute;
    z-index: 1;
    top: var(--space-3);
    left: var(--space-3);
    display: flex;
    gap: var(--space-3);
  }
</style>
