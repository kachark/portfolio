<script lang="ts">
  // The ship. Loads the full-window 3D cabin when the device can take it;
  // otherwise (or until it loads) shows a still porthole with the manifest as
  // plain links and entries in a modal side panel. In 3D the manifest is the
  // hologram on the armrest; hovering a target acquires it, a press locks it
  // and opens its entry in the reading panel, beside the arm's scan. The
  // reticle over the canvas follows the target (select/, hud/).
  import { onMount, type Component, type ComponentProps } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { pushState, replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import EntryView from '$lib/components/EntryView.svelte';
  import Identity from '$lib/hud/Identity.svelte';
  import { COMPACT_QUERY } from '$lib/hud/layout';
  import PocketManifest from '$lib/hud/PocketManifest.svelte';
  import ReadingPanel from '$lib/hud/ReadingPanel.svelte';
  import Reticle from '$lib/hud/Reticle.svelte';
  import { remember, visit } from '$lib/hud/visit.svelte';
  import { entries, getEntry } from '$lib/content';
  import type ShipComponent from '$lib/scene/Ship.svelte';
  import { planetFromSeed, randomSeed } from '$lib/scene/planet/params';
  import type { Rect } from '$lib/scene/select/screen';
  import { selection } from '$lib/scene/select/selection.svelte';
  import TacticalPlot from '$lib/scene/select/TacticalPlot.svelte';
  import { fixes } from '$lib/scene/select/track.svelte';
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
  const designation = $derived(`${planet.designation} · ${planet.kind.replace('-', ' ')}`);
  $effect(() => {
    if (openSlug) remember('locked');
  });

  // How the viewer reaches for things decides what a press means (a tap
  // previews first; see pressIntent).
  function onpointerdown(e: PointerEvent) {
    selection.input = e.pointerType === 'touch' ? 'touch' : 'mouse';
  }
  function onkeydown(e: KeyboardEvent) {
    selection.input = 'keyboard';
    if (!Ship || e.key !== 'Escape') return;
    if (openSlug) release();
    else selection.acquired = null;
  }

  /** A tapped preview stands this long before it clears, ms. */
  const TOUCH_PREVIEW = 6000;
  $effect(() => {
    const slug = selection.acquired;
    if (!slug || selection.input !== 'touch') return;
    const timer = setTimeout(() => {
      if (selection.acquired === slug) selection.acquired = null;
    }, TOUCH_PREVIEW);
    return () => clearTimeout(timer);
  });

  // First visit: the first object to come well into view is acquired for a
  // moment and tagged "select to open", so it is plain these are things to
  // open. Once per visit, and never over the viewer's own choice.
  const HINT_TIME = 2400;
  let hint = $state<string | null>(null);
  $effect(() => {
    const slug = fixes.sighted;
    if (!slug || visit.hinted || visit.locked || selection.acquired || openSlug) return;
    remember('hinted');
    hint = selection.acquired = slug;
    setTimeout(() => {
      if (selection.acquired === slug) selection.acquired = null;
      hint = null;
    }, HINT_TIME);
  });

  // On small screens the armrest manifest is out of frame: a pocket list stands in.
  const compact = new MediaQuery(COMPACT_QUERY);

  /** Where the reading panel sits, for the reticle to keep clear of. */
  let cover = $state<Rect | null>(null);
  /** px the phone masthead takes off the top of the view, likewise. */
  let head = $state(0);

  // Polite announcements for screen readers as targets lock and release.
  let announcement = $state('');
  let announced: string | null = null;
  $effect(() => {
    const title = openEntry?.title ?? null;
    if (title === announced) return;
    announcement = title ? `Locked: ${title}. Entry open.` : announced ? 'Released.' : '';
    announced = title;
  });
</script>

<svelte:window {onkeydown} onpointerdowncapture={onpointerdown} />

{#if Ship}
  <Ship {planet} {entries} onselect={open} onrelease={release} selected={openSlug ?? null} />
  <Identity {designation} bind:head />
  <Reticle
    acquired={fixes.acquired}
    locked={fixes.locked}
    {entries}
    {cover}
    {head}
    {hint}
    touch={selection.input === 'touch'}
    onopen={open}
  />

  <!-- The reading panel: crisp DOM in the reading fonts. The manifest stays
       the way in. For the swarm it carries the tactical plot. -->
  {#if openEntry}
    <div style:--data={data}>
      <ReadingPanel entry={openEntry} onrelease={release} bind:cover>
        {#snippet lead()}
          {#if openEntry.object === 'swarm'}<TacticalPlot color={data} />{/if}
        {/snippet}
      </ReadingPanel>
    </div>
  {/if}
  {#if compact.current && !openEntry}<PocketManifest {entries} onselect={open} />{/if}
  <p class="visually-hidden" aria-live="polite">{announcement}</p>
{:else}
  <main>
    <Identity designation={seed ? designation : undefined} />
    <section class="view" aria-label="View from the porthole">
      <div class="still" aria-hidden="true"></div>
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
      /* Clear of the masthead. */
      padding-top: calc(var(--space-6) + var(--space-5));
    }
  }
</style>
