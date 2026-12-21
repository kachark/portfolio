<script lang="ts">
  // /lab?object=satellite | /lab?planet=1234 | /lab?item=mug|bobblehead|figurine|polaroid|arm
  // Inspect one object (orbit controls, real scene lights) or the planet.
  import { Canvas } from '@threlte/core';
  import { ACESFilmicToneMapping } from 'three';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { isObjectId, objects } from '$lib/scene/objects/registry';
  import { planetFromSeed } from '$lib/scene/planet/params';
  import Scene from './Scene.svelte';

  const ITEMS = ['mug', 'bobblehead', 'figurine', 'polaroid', 'arm'];

  const objectParam = $derived(page.url.searchParams.get('object'));
  const objectId = $derived(isObjectId(objectParam) ? objectParam : null);
  const planetSeed = $derived(Number(page.url.searchParams.get('planet')) || 0);
  const planet = $derived(planetFromSeed(planetSeed || 1));
  const item = $derived(page.url.searchParams.get('item'));
  let armOpen = $state(false);
</script>

<div class="lab">
  <nav class="label">
    {#each Object.keys(objects) as id (id)}<a href="{resolve('/lab')}?object={id}">{id}</a>{/each}
    {#each ITEMS as id (id)}<a href="{resolve('/lab')}?item={id}">
        {id}
      </a>{/each}
    {#if item === 'arm'}<button onclick={() => (armOpen = !armOpen)}>toggle arm</button>{/if}
    <a href="{resolve('/lab')}?planet={Math.ceil(Math.random() * 1e6)}">random planet</a>
    <span>{planetSeed ? `${planet.designation} · ${planet.kind} · seed ${planetSeed}` : ''}</span>
  </nav>
  <Canvas toneMapping={ACESFilmicToneMapping}>
    <Scene {objectId} {item} {planet} showPlanet={planetSeed > 0} {armOpen} />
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
