<script lang="ts">
  // Who this is, quietly, in the corner of the HUD: name, one line, and the
  // planet outside. Not a banner: the window is the page.
  import { identity } from '$lib/content/identity';

  let { designation }: { designation?: string } = $props();
</script>

<header class="identity">
  <h1>{identity.name}</h1>
  <p class="line">{identity.line}</p>
  {#if designation}<p class="label">{designation}</p>{/if}
</header>

<style>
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
  @media (max-width: 43.75rem) {
    .identity {
      top: var(--space-3);
      left: var(--space-3);
    }
  }
</style>
