<script lang="ts">
  // The ship. Loads the full-window 3D cabin when the device can take it;
  // otherwise (or until it loads) shows a still porthole with the manifest as
  // plain links and entries in a side panel. In 3D the manifest is the desk
  // hologram and entries open on the robotic arm's panel.
  import { onMount } from 'svelte';
  import { pushState, replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import EntryView from '$lib/components/EntryView.svelte';
  import CabinLink from '$lib/making-of/CabinLink.svelte';
  import { entries } from '$lib/content';
  import { planetFromSeed, randomSeed, type PlanetParams } from '$lib/scene/planet/params';
  import type { Entry } from '$lib/content/types';
  import type { Component, Snippet } from 'svelte';

  let Ship = $state<Component<{
    planet: PlanetParams;
    entries: Entry[];
    onselect: (slug: string) => void;
    onrelease: () => void;
    selected: string | null;
    panel?: Snippet;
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
    if (canRender3D()) Ship = (await import('$lib/scene/Ship.svelte')).default;
  });

  // Selecting another entry while one is open swaps it rather than stacking
  // history, so one Back (or Esc) always releases.
  function open(slug: string) {
    if (slug === openSlug) return;
    const go = openSlug ? replaceState : pushState;
    go(resolve('/manifest/[slug]', { slug }), { entry: slug });
  }
  const release = () => openSlug && history.back();

  /** Move focus into the panel; give it back (e.g. to the manifest row) on release. */
  function focusHere(node: HTMLElement) {
    const from = document.activeElement as HTMLElement | null;
    node.focus({ preventScroll: true });
    return () => from?.isConnected && from.focus({ preventScroll: true });
  }

  function onlink(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    open(slug);
  }

  const openSlug = $derived(page.state.entry);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && release()} />

<!-- The reading panel beside the arm's scan: crisp DOM in the reading fonts.
     Focus moves here when it opens; the manifest stays the way in. -->
{#snippet panel()}
  <section class="reading" tabindex="-1" aria-label="Selected entry" {@attach focusHere}>
    <button class="label close" onclick={release}>Release · Esc</button>
    {#if openSlug}<EntryView slug={openSlug} />{/if}
  </section>
{/snippet}

{#if Ship}
  <Ship
    {planet}
    {entries}
    onselect={open}
    onrelease={release}
    selected={openSlug ?? null}
    {panel}
  />
  <p class="label hud">{planet.designation} · {planet.kind.replace('-', ' ')}</p>
{:else}
  <main>
    <section class="view" aria-label="View from the porthole">
      <div class="still" aria-hidden="true"></div>
      {#if seed}
        <p class="label readout">{planet.designation} · {planet.kind.replace('-', ' ')}</p>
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
{/if}
<CabinLink />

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
  .hud {
    position: fixed;
    top: var(--space-4);
    left: var(--space-4);
    margin: 0;
    pointer-events: none;
  }
  /* Slim reading panel, screen-aligned beside the scan (see cabin/Arm.svelte). */
  .reading {
    position: relative;
    box-sizing: border-box;
    width: clamp(17rem, 23vw, 23rem);
    max-height: min(50vh, 32rem);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-5) var(--space-4) var(--space-4);
    font-size: var(--step--1);
    color: var(--ink);
    background: color-mix(in oklab, var(--bg) 88%, transparent);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: 0 1.5rem 3rem rgb(0 0 0 / 0.55);
    backdrop-filter: blur(8px);
    animation: slide-in 360ms var(--ease-out);
    outline: none;
  }
  .reading :global(h1) {
    font-size: var(--step-2);
    margin-bottom: var(--space-3);
  }
  .reading .close {
    top: var(--space-3);
    right: var(--space-3);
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
