<script lang="ts">
  // The ship. Loads the full-window 3D cabin when the device can take it;
  // otherwise (or until it loads) shows a still porthole with the manifest as
  // plain links and entries in a modal side panel. In 3D the manifest is the
  // desk hologram, and an entry opens in a reading panel docked on the right,
  // beside the arm's scan of the selected object.
  import { onMount, type Component, type ComponentProps } from 'svelte';
  import { pushState, replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import EntryView from '$lib/components/EntryView.svelte';
  import CabinLink from '$lib/making-of/CabinLink.svelte';
  import { entries, getEntry } from '$lib/content';
  import type ShipComponent from '$lib/scene/Ship.svelte';
  import { planetFromSeed, randomSeed } from '$lib/scene/planet/params';
  import TacticalPlot from '$lib/scene/select/TacticalPlot.svelte';
  import { dataColor } from '$lib/theme/tokens';

  let Ship = $state<Component<ComponentProps<typeof ShipComponent>> | null>(null);
  let seed = $state(0);
  const planet = $derived(planetFromSeed(seed));
  const data = $derived(dataColor[planet.kind]);

  // Reduced motion keeps the 3D view: the scene calms itself (no sway, no
  // blinking, slower drift, instant arm).
  function canRender3D() {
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

  /** Where focus was before the entry opened, to give it back on release. */
  function returnFocus() {
    const from = document.activeElement;
    return () => {
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }

  /** Move focus into the reading panel; give it back (e.g. to the manifest row) on release. */
  function focusHere(node: HTMLElement) {
    const restore = returnFocus();
    node.focus({ preventScroll: true });
    return restore;
  }

  /**
   * The lo-fi entry panel as a native modal dialog: the browser moves focus
   * in, keeps it there and makes the page behind inert. Esc releases.
   */
  function modal(dialog: HTMLDialogElement) {
    const restore = returnFocus();
    dialog.showModal();
    const cancel = (event: Event) => {
      event.preventDefault();
      release();
    };
    dialog.addEventListener('cancel', cancel);
    return () => {
      dialog.removeEventListener('cancel', cancel);
      restore();
    };
  }

  function onlink(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    open(slug);
  }

  const openSlug = $derived(page.state.entry);
  const openEntry = $derived(openSlug ? getEntry(openSlug)?.entry : undefined);
</script>

<svelte:window onkeydown={(e) => Ship && e.key === 'Escape' && release()} />

{#if Ship}
  <Ship {planet} {entries} onselect={open} onrelease={release} selected={openSlug ?? null} />
  <p class="label hud">{planet.designation} · {planet.kind.replace('-', ' ')}</p>

  <!-- The reading panel, docked on the right beside the arm's scan: crisp DOM
       in the reading fonts. Focus moves here when it opens; the manifest
       stays the way in. For the swarm it carries the tactical plot. -->
  {#if openSlug}
    <section
      class="reading"
      style:--data={data}
      tabindex="-1"
      aria-label="Selected entry"
      {@attach focusHere}
    >
      <button class="label close" onclick={release}>Release · Esc</button>
      {#if openEntry?.object === 'swarm'}<TacticalPlot color={data} />{/if}
      <EntryView slug={openSlug} />
    </section>
  {/if}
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
      <dialog class="panel" aria-label="Manifest entry" {@attach modal}>
        <button class="label close" onclick={release}>Close · Esc</button>
        <EntryView slug={openSlug} />
      </dialog>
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
  /* Docked in the right third, clear of the planet and the locked object;
     the arm's scan stands just left of its lower edge. It arrives as the arm
     does (Arm.svelte OPEN_TIME). */
  .reading {
    position: fixed;
    top: var(--space-6);
    right: var(--space-5);
    width: clamp(18rem, 27vw, 26rem);
    max-height: calc(100dvh - 2 * var(--space-6));
    overflow-y: auto;
    overscroll-behavior: contain;
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5) var(--space-4) var(--space-4);
    font-size: var(--step--1);
    color: var(--ink);
    background: color-mix(in oklab, var(--bg) 86%, transparent);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: 0 1.5rem 3rem rgb(0 0 0 / 0.55);
    backdrop-filter: blur(8px);
    animation: slide-in 420ms 0.55s var(--ease-out) both;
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
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    overflow-y: auto;
    padding: var(--space-6) var(--space-5);
    color: var(--ink);
    background: color-mix(in oklab, var(--surface) 92%, transparent);
    border: 0;
    border-left: 1px solid var(--line);
    backdrop-filter: blur(10px);
    animation: slide-in 420ms var(--ease-out);
  }
  .panel::backdrop {
    background: rgb(0 0 0 / 0.35);
  }
  .close {
    position: absolute;
    top: var(--space-4);
    right: var(--space-4);
    background: none;
    border: 0;
    cursor: pointer;
  }
  @media (prefers-reduced-motion: reduce) {
    .reading {
      animation: none;
    }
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
