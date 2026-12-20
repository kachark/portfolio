<script lang="ts">
  // The ship. Loads the 3D porthole when the device can take it; otherwise
  // (or until it loads) shows a still porthole. The manifest list is always
  // present, so every entry is reachable without the scene.
  import { onMount } from 'svelte';
  import { pushState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import EntryView from '$lib/components/EntryView.svelte';
  import { entries } from '$lib/content';
  import { planetFromSeed, randomSeed, type PlanetParams } from '$lib/scene/planet/params';
  import type { Entry } from '$lib/content/types';
  import type { Component } from 'svelte';

  let Porthole = $state<Component<{
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
  }> | null>(null);
  let seed = $state(0);
  const planet = $derived(planetFromSeed(seed));

  function canRender3D() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (new URLSearchParams(location.search).has('lofi')) return false;
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  onMount(async () => {
    const fromUrl = Number(new URLSearchParams(location.search).get('planet'));
    seed = Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : randomSeed();
    if (canRender3D()) Porthole = (await import('$lib/scene/Porthole.svelte')).default;
  });

  function open(slug: string) {
    pushState(resolve('/manifest/[slug]', { slug }), { entry: slug });
  }

  function onlink(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    open(slug);
  }

  const openSlug = $derived(page.state.entry);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && openSlug && history.back()} />

<main>
  <section class="view" aria-label="View from the porthole">
    {#if Porthole}
      <Porthole {planet} {entries} onselect={open} />
    {:else}
      <div class="still" aria-hidden="true"></div>
    {/if}
    {#if seed}
      <p class="label readout">
        {planet.designation} · {planet.kind.replace('-', ' ')}
      </p>
    {/if}
  </section>

  <aside class="console">
    <p class="label">Manifest</p>
    <ol>
      {#each entries as entry (entry.slug)}
        <li>
          <a
            href={resolve('/manifest/[slug]', { slug: entry.slug })}
            onclick={(e) => onlink(e, entry.slug)}
          >
            {entry.title}
          </a>
        </li>
      {/each}
    </ol>
    <a class="label" href={resolve('/manifest')}>Text version</a>
  </aside>

  {#if openSlug}
    <div class="panel" role="dialog" aria-modal="true" aria-label="Manifest entry">
      <button class="label close" onclick={() => history.back()}>Close · Esc</button>
      <EntryView slug={openSlug} />
    </div>
  {/if}
</main>

<style>
  main {
    min-height: 100dvh;
    display: grid;
    grid-template-columns: 1fr;
    place-items: center;
    background: radial-gradient(80% 60% at 50% 45%, #0e1015, var(--bg));
    overflow: hidden;
  }
  .view {
    position: relative;
    display: grid;
    place-items: center;
  }
  .still {
    width: min(88vmin, 56rem);
    aspect-ratio: 1;
    border-radius: 50%;
    background:
      radial-gradient(circle at 38% 80%, #2b4a6b 0 30%, transparent 30.5%),
      radial-gradient(circle at 50% 50%, #000 0 70%, #000);
    box-shadow:
      0 0 0 1.1rem #1d2026,
      0 2rem 6rem rgb(0 0 0 / 0.7);
  }
  .readout {
    position: absolute;
    bottom: -2.75rem;
    margin: 0;
  }
  .console {
    position: fixed;
    left: var(--space-5);
    bottom: var(--space-5);
    display: grid;
    gap: var(--space-2);
    font-size: var(--step--1);
  }
  .console ol {
    list-style: none;
    margin: 0 0 var(--space-2);
    padding: 0;
    display: grid;
    gap: var(--space-1);
  }
  .console a {
    color: var(--ink-dim);
    text-decoration: none;
  }
  .console a:hover {
    color: var(--ink);
  }
  .panel {
    position: fixed;
    inset: 0 0 0 auto;
    width: min(40rem, 100vw);
    overflow-y: auto;
    padding: var(--space-6) var(--space-5);
    background: color-mix(in oklab, var(--surface) 92%, transparent);
    border-left: 1px solid var(--line);
    backdrop-filter: blur(10px);
    animation: slide-in 420ms var(--ease-out);
  }
  .close {
    position: absolute;
    top: var(--space-4);
    right: var(--space-4);
    background: none;
    border: 0;
    cursor: pointer;
  }
  @keyframes slide-in {
    from {
      transform: translateX(2rem);
      opacity: 0;
    }
  }
  @media (max-width: 48rem) {
    .console {
      position: static;
      padding: var(--space-5) var(--space-4);
    }
    main {
      align-content: start;
      padding-top: var(--space-5);
    }
  }
</style>
