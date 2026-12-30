<script lang="ts">
  // Who this is, quietly, in the corner of the HUD: name, one line, and the
  // planet outside. Not a banner: the window is the page.
  //
  // On wide windows it is a plate top left, with the making-of link in the
  // opposite corner. A phone has no room for two corners, so there both share a
  // masthead across the head of the window, with no plate over the view.
  import { identity } from '$lib/content/identity';
  import CabinLink from '$lib/making-of/CabinLink.svelte';

  let {
    designation,
    head = $bindable(0)
  }: {
    designation?: string;
    /** px the masthead takes off the top of the view; 0 where there is only the plate. */
    head?: number;
  } = $props();
</script>

<div class="masthead" bind:offsetHeight={head}>
  <header class="identity">
    <h1>{identity.name}</h1>
    <p class="line">{identity.line}</p>
    {#if designation}<p class="label">{designation}</p>{/if}
  </header>
  <CabinLink />
</div>

<style>
  /* Only a box of its own on phones: elsewhere the plate and the link are each fixed. */
  .masthead {
    display: contents;
  }
  .identity {
    position: fixed;
    top: var(--space-4);
    left: var(--space-4);
    z-index: 2;
    display: grid;
    gap: 0.3rem;
    max-width: min(22rem, calc(100vw - 2 * var(--space-4)));
    padding: 0.7rem 0.9rem 0.75rem;
    pointer-events: none;
    /* A quiet plate, so the name reads over whatever is on the glass behind it. */
    background: color-mix(in oklab, var(--bg) 72%, transparent);
    border-left: 1px solid var(--line);
    border-radius: 0 var(--radius) var(--radius) 0;
    backdrop-filter: blur(8px);
  }
  h1 {
    margin: 0;
    font-family: var(--font-serif);
    font-size: var(--step-1);
    font-weight: 500;
    line-height: 1.1;
    letter-spacing: -0.01em;
    color: var(--ink);
  }
  .line {
    margin: 0;
    font-size: var(--step--1);
    line-height: 1.4;
    color: var(--ink-dim);
  }
  .label {
    margin: 0.35rem 0 0;
    color: var(--ink-faint);
  }

  /* Phones, upright or on their side: the masthead. */
  @media (max-width: 43.75rem), (max-height: 30rem) and (pointer: coarse) {
    .masthead {
      position: fixed;
      inset: 0 0 auto;
      z-index: 1; /* its shadow falls behind the reticle, which comes later in the page */
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: baseline;
      column-gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      pointer-events: none;
    }
    /* The hull's shadow, deepest at the browser's own bar and gone before the
       stars: it carries the type without an edge of its own. */
    .masthead::before {
      content: '';
      position: absolute;
      inset: 0 0 -2.5rem;
      z-index: -1;
      background: linear-gradient(
        to bottom in oklab,
        var(--bg),
        color-mix(in oklab, var(--bg) 74%, transparent) 40%,
        color-mix(in oklab, var(--bg) 30%, transparent) 72%,
        transparent
      );
    }
    .identity {
      display: contents;
    }
    .line {
      grid-column: 1 / -1;
      grid-row: 2;
      /* Tucks up under the name, inside the link's finger-sized row. */
      margin-top: -0.45rem;
      /* A hair tighter, to hold one line on a 360px phone. */
      letter-spacing: -0.006em;
      text-wrap: balance;
    }
    /* The dash carries the planet's designation, in full view here. */
    .label {
      display: none;
    }
  }
  /* On its side there is width to spare and no height: one row. */
  @media (min-width: 43.8125rem) and (max-height: 30rem) and (pointer: coarse) {
    .masthead {
      grid-template-columns: auto 1fr auto;
      column-gap: var(--space-4);
    }
    .line {
      grid-column: 2;
      grid-row: 1;
      /* Toward the link, clear of the photos on the left of the window. */
      justify-self: end;
      margin-top: 0;
    }
  }
</style>
