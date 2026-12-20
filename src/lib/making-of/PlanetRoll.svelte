<script lang="ts">
  // The live planet with a re-roll. The page owns the seed, so the data
  // colour everywhere else follows whichever planet is showing. Without
  // WebGL2 (or before it loads) a still disc in the planet's air colour
  // stands in, with a plain sentence saying so.
  import type { Component } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import type { PlanetParams } from '$lib/scene/planet/params';
  import { design, noWebgl } from '$lib/content/making-of/copy';

  let { planet, onroll }: { planet: PlanetParams; onroll: () => void } = $props();

  let Live = $state<Component<{ planet: PlanetParams }> | null>(null);
  let unsupported = $state(false);

  function webgl2() {
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  /** Load three.js only when the viewer is about to scroll the planet into view. */
  const NEAR = '400px';
  const whenNear: Attachment<HTMLElement> = (node) => {
    if (!webgl2()) {
      unsupported = true;
      return;
    }
    const io = new IntersectionObserver(
      async ([hit]) => {
        if (!hit.isIntersecting) return;
        io.disconnect();
        Live = (await import('./PlanetCanvas.svelte')).default;
      },
      { rootMargin: NEAR }
    );
    io.observe(node);
    return () => io.disconnect();
  };

  const kindName = $derived(planet.kind.replace('-', ' '));
</script>

<figure class="roll">
  <div class="view" {@attach whenNear}>
    {#if Live}
      <Live {planet} />
    {:else}
      <div class="still" aria-hidden="true"></div>
    {/if}
    <span class="corner tl" aria-hidden="true"></span>
    <span class="corner br" aria-hidden="true"></span>
  </div>
  <figcaption>
    <p class="readout label" aria-live="polite">
      <span>{planet.designation}</span>
      <span>{kindName}</span>
      <span class="data">data · {design.dataNotes[planet.kind]}</span>
    </p>
    <button type="button" class="label" onclick={onroll}>{design.roll.label} ↻</button>
    <p class="hint">{unsupported ? noWebgl : design.roll.hint}</p>
  </figcaption>
</figure>

<style>
  .roll {
    margin: 0;
    display: grid;
    gap: var(--space-3);
  }
  .view {
    position: relative;
    aspect-ratio: 1;
    background: var(--void);
    outline: 1px solid var(--seam);
  }
  .view :global(canvas) {
    display: block;
  }
  .still {
    position: absolute;
    inset: 9%;
    border-radius: 50%;
    background: radial-gradient(
      circle at 78% 18%,
      var(--atmosphere),
      color-mix(in oklab, var(--atmosphere) 22%, var(--void)) 42%,
      var(--void) 72%
    );
  }
  /* Brass registration marks on two corners, like a viewfinder. */
  .corner {
    position: absolute;
    width: 0.9rem;
    height: 0.9rem;
    border: 0 solid var(--brass);
    pointer-events: none;
  }
  .tl {
    top: -1px;
    left: -1px;
    border-width: 1px 0 0 1px;
  }
  .br {
    right: -1px;
    bottom: -1px;
    border-width: 0 1px 1px 0;
  }
  figcaption {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-2) var(--space-3);
    align-items: center;
  }
  .readout {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    color: var(--parchment);
  }
  .data {
    color: var(--data);
  }
  button {
    color: var(--parchment);
    background: none;
    border: 1px solid var(--seam);
    padding: var(--space-2) var(--space-3);
    cursor: pointer;
    transition:
      color 160ms,
      border-color 160ms;
  }
  button:hover {
    color: var(--sodium);
    border-color: var(--sodium);
  }
  .hint {
    grid-column: 1 / -1;
    margin: 0;
    font-size: var(--step--1);
    color: var(--ash);
  }
</style>
