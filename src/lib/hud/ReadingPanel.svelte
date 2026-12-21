<script lang="ts">
  // The reading panel for the locked entry. On wide windows it docks on the
  // right at a comfortable measure; on small screens (COMPACT_QUERY) it is a
  // bottom sheet at ~60% height with a grip: drag or tap it to expand, drag
  // it down to release. Locking another target swaps the content in place
  // (no close and reopen). Focus moves in when it opens and goes back to
  // where it came from when it closes.
  import type { Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import { quintOut } from 'svelte/easing';
  import { fade, fly } from 'svelte/transition';
  import EntryView from '$lib/components/EntryView.svelte';
  import type { Entry } from '$lib/content/types';
  import type { Rect } from '$lib/scene/select/screen';
  import { designation } from '$lib/scene/select/selection.svelte';
  import { COMPACT_QUERY } from './layout';

  let {
    entry,
    onrelease,
    lead,
    cover = $bindable(null)
  }: {
    entry: Entry;
    onrelease: () => void;
    /** Shown above the entry (the swarm's tactical plot). */
    lead?: Snippet;
    /** Where the panel sits, px, so the reticle can keep clear of it. */
    cover?: Rect | null;
  } = $props();

  const compact = new MediaQuery(COMPACT_QUERY);
  let expanded = $state(false);
  /** px the sheet is dragged down (negative: up) while a finger is on the grip. */
  let drag = $state(0);
  let dragging = $state(false);
  /** Content below the fold: show the fade at the bottom. */
  let more = $state(false);

  /** Drag down past this share of the sheet's height releases it (or un-expands it). */
  const DISMISS = 0.25;
  /** Drag up by this many px expands the sheet. */
  const EXPAND_PX = 48;
  /** A press on the grip that moves less than this is a tap. */
  const TAP_PX = 6;
  /** px of slide as the panel arrives. */
  const ARRIVE = 32;

  /** Focus in on open; give it back (e.g. to the manifest row) on release. */
  function focusIn(node: HTMLElement) {
    const from = document.activeElement;
    node.focus({ preventScroll: true });
    return () => {
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }

  // Each newly locked entry starts at its top, collapsed, with focus on it.
  let section = $state<HTMLElement>();
  let scroller = $state<HTMLElement>();
  $effect(() => {
    void entry.slug;
    expanded = false;
    scroller?.scrollTo({ top: 0 });
    section?.focus({ preventScroll: true });
  });

  /** Keep `cover` in step with where the panel sits (layout box, not the slide). */
  function measure(node: HTMLElement) {
    const update = () =>
      (cover = {
        x: node.offsetLeft,
        y: node.offsetTop,
        w: node.offsetWidth,
        h: node.offsetHeight
      });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      removeEventListener('resize', update);
      cover = null;
    };
  }

  function overflow() {
    if (!scroller) return;
    more = scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2;
  }
  /** Re-check the fold whenever the entry's content or the panel changes size. */
  function watchFold(content: HTMLElement) {
    const observer = new ResizeObserver(overflow);
    observer.observe(content);
    if (scroller) observer.observe(scroller);
    return () => observer.disconnect();
  }

  // The grip: a pointer drag that the page follows, settling on release.
  let startY = 0;
  function grab(e: PointerEvent) {
    startY = e.clientY;
    dragging = true;
    drag = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function pull(e: PointerEvent) {
    if (dragging) drag = e.clientY - startY;
  }
  function settle() {
    if (!dragging || !section) return;
    dragging = false;
    const moved = drag;
    drag = 0;
    // A tap is left to the button's click (which keyboards use too).
    if (Math.abs(moved) < TAP_PX) return;
    if (moved < -EXPAND_PX) expanded = true;
    else if (moved > section.offsetHeight * DISMISS) {
      if (expanded) expanded = false;
      else onrelease();
    }
  }

  /** Slide in from the right, or up from below as a sheet (quintOut is close to --ease-out). */
  const arrive = (node: Element) =>
    fly(node, {
      ...(compact.current ? { y: ARRIVE * 4 } : { x: ARRIVE }),
      duration: prefersReducedMotion.current ? 0 : 360,
      easing: quintOut
    });
</script>

<section
  bind:this={section}
  class={['reading', { expanded, dragging }]}
  style:--drag="{Math.max(drag, expanded ? 0 : -EXPAND_PX * 2)}px"
  tabindex="-1"
  aria-labelledby="reading-designation"
  {@attach focusIn}
  {@attach measure}
  transition:arrive
>
  {#if compact.current}
    <button
      class="grip"
      aria-expanded={expanded}
      aria-label={expanded ? 'Collapse entry' : 'Expand entry'}
      onpointerdown={grab}
      onpointermove={pull}
      onpointerup={settle}
      onpointercancel={settle}
      onclick={() => (expanded = !expanded)}
    >
      <span aria-hidden="true"></span>
    </button>
  {/if}
  <div class="bar">
    <p class="label" id="reading-designation">
      <span class="visually-hidden">Locked: {entry.title}. </span>
      <span aria-hidden="true">{designation(entry.order, entry.object)} · Locked</span>
    </p>
    <button class="label release" onclick={onrelease}>
      Release <kbd>Esc</kbd>
      <span aria-hidden="true" class="x"></span>
    </button>
  </div>
  <div class={['scroll', { more }]} bind:this={scroller} onscroll={overflow}>
    {#key entry.slug}
      <div
        class="content"
        in:fade={{ duration: prefersReducedMotion.current ? 0 : 160 }}
        {@attach watchFold}
      >
        {@render lead?.()}
        <EntryView slug={entry.slug} />
      </div>
    {/key}
  </div>
</section>

<style>
  .reading {
    --pad: clamp(var(--space-4), 2.6vw, var(--space-5));
    position: fixed;
    z-index: 3;
    top: var(--space-5);
    right: var(--space-4);
    max-height: calc(100dvh - 2 * var(--space-5));
    /* ~62-68 characters of the serif body at 17px: 560-640px at 1440 wide. */
    width: clamp(22rem, 40vw, 40rem);
    display: grid;
    grid-template-rows: auto 1fr;
    color: var(--ink);
    background: color-mix(in oklab, var(--bg) 88%, transparent);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: 0 1.5rem 3rem rgb(0 0 0 / 0.55);
    backdrop-filter: blur(10px);
    outline: none;
  }
  .reading:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: 3px;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--pad);
    border-bottom: 1px solid color-mix(in oklab, var(--line) 70%, transparent);
  }
  .bar .label {
    margin: 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--signal);
  }
  .release {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    margin: -0.5rem -0.5rem -0.5rem 0;
    padding: 0 0.5rem;
    background: none;
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
    transition: color 160ms var(--ease-out);
  }
  .release:hover {
    color: var(--ink);
  }
  /* No Esc key to press on touch screens. */
  @media (hover: none) {
    kbd {
      display: none;
    }
  }
  kbd {
    font: inherit;
    padding: 0.05rem 0.3rem;
    border: 1px solid var(--line);
    border-radius: 3px;
    color: var(--ink-faint);
  }
  .x {
    position: relative;
    width: 0.7rem;
    height: 0.7rem;
  }
  .x::before,
  .x::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 0;
    width: 1px;
    height: 100%;
    background: currentColor;
    rotate: 45deg;
  }
  .x::after {
    rotate: -45deg;
  }
  .scroll {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-4) var(--pad) var(--space-5);
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;
  }
  /* More below the fold: the text fades out at the bottom edge. */
  .scroll.more {
    mask-image: linear-gradient(to bottom, #000 calc(100% - 3rem), transparent);
  }
  .content {
    display: grid;
    gap: var(--space-4);
  }
  .content :global(.prose) {
    font-size: var(--step-0);
    line-height: 1.6;
    max-width: 66ch;
  }
  .content :global(h1) {
    font-size: clamp(var(--step-2), 2.6vw, var(--step-3));
  }

  /* Small screens: a bottom sheet. */
  @media (max-width: 43.75rem) {
    .reading {
      top: auto;
      left: 0;
      right: 0;
      bottom: 0;
      width: auto;
      height: 60dvh;
      max-height: none;
      grid-template-rows: auto auto 1fr;
      padding-bottom: env(safe-area-inset-bottom);
      border-width: 1px 0 0;
      border-radius: 12px 12px 0 0;
      translate: 0 var(--drag);
      transition:
        height 320ms var(--ease-out),
        translate 320ms var(--ease-out);
    }
    .reading.expanded {
      height: 92dvh;
    }
    .reading.dragging {
      transition: none;
    }
    .grip {
      display: grid;
      place-items: center;
      height: 1.75rem;
      padding: 0;
      background: none;
      border: 0;
      cursor: grab;
      touch-action: none;
    }
    .grip span {
      width: 2.5rem;
      height: 4px;
      border-radius: 2px;
      background: var(--line);
    }
    .bar {
      padding-top: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .reading {
      transition: none;
    }
  }
</style>
