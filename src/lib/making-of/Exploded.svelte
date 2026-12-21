<script lang="ts">
  // The scene, layer by layer. A sticky stack of plates reads as the porthole
  // view while the first step is in view, then tilts and pulls apart; each
  // later step lights its own plate. Steps are ordinary headed text, so the
  // section reads top to bottom without the drawing (or without JS: the
  // prerendered stack starts exploded).
  import type { Attachment } from 'svelte/attachments';
  import type { Layer, LayerId } from '$lib/content/making-of/copy';
  import Plate from './Plate.svelte';

  let { layers }: { layers: Layer[] } = $props();

  const plates = $derived(
    layers.filter((l): l is Layer & { id: Exclude<LayerId, 'all'> } => l.id !== 'all')
  );

  let active = $state<LayerId | null>(null);
  /** Collapsed (the composite view) only while its own step is current. */
  const collapsed = $derived(active === 'all');

  // A step is current while it crosses a thin band through the middle of the
  // viewport; one observer serves every step.
  const BAND = '-45% 0px -45% 0px';
  const ids = new WeakMap<Element, LayerId>();
  let observer: IntersectionObserver | undefined;
  const watch =
    (id: LayerId): Attachment<HTMLElement> =>
    (node) => {
      observer ??= new IntersectionObserver(
        (hits) => {
          for (const hit of hits) if (hit.isIntersecting) active = ids.get(hit.target) ?? active;
        },
        { rootMargin: BAND }
      );
      ids.set(node, id);
      observer.observe(node);
      return () => {
        ids.delete(node);
        observer?.unobserve(node);
      };
    };
</script>

<div class={['exploded', { collapsed, live: active !== null }]}>
  <div class="stage" aria-hidden="true">
    <div class="stack">
      {#each plates as plate, i (plate.id)}
        <div
          class={['plate', { lit: active === plate.id }]}
          style:--i={i - (plates.length - 1) / 2}
        >
          <Plate layer={plate.id} />
          <span class="code">{plate.code} · {plate.name}</span>
        </div>
      {/each}
    </div>
  </div>

  <ol class="steps">
    {#each layers as layer (layer.id)}
      <li class={['step', { current: active === layer.id }]} {@attach watch(layer.id)}>
        <h3><span class="label">{layer.code}</span> {layer.name}</h3>
        {#each layer.body as p, i (i)}<p>{p}</p>{/each}
      </li>
    {/each}
  </ol>
</div>

<style>
  /* Registered so the explode eases instead of jumping between states. */
  @property --explode {
    syntax: '<number>';
    inherits: true;
    initial-value: 1;
  }

  .exploded {
    --explode: 1;
    --gap: 4.2rem;
    --shrink: 0.2;
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: var(--space-6);
    transition: --explode 1100ms var(--ease-out);
  }
  .exploded.collapsed {
    --explode: 0;
  }

  .stage {
    position: sticky;
    top: 12vh;
    height: 76vh;
    display: grid;
    place-items: center;
    perspective: 1800px;
  }
  .stack {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 10;
    transform-style: preserve-3d;
    transform: rotateX(calc(var(--explode) * 58deg)) rotateZ(calc(var(--explode) * -30deg))
      scale(calc(1 - var(--explode) * var(--shrink)));
  }
  .plate {
    position: absolute;
    inset: 0;
    transform: translateZ(calc(var(--i) * var(--explode) * var(--gap)));
    outline: 1px solid color-mix(in oklab, var(--seam) calc(var(--explode) * 100%), transparent);
    background: color-mix(in oklab, var(--umber) calc(var(--explode) * 8%), transparent);
    transition:
      opacity 500ms var(--ease-out),
      outline-color 500ms var(--ease-out);
  }
  .live:not(.collapsed) .plate:not(.lit) {
    opacity: 0.45;
  }
  .plate.lit {
    outline-color: var(--data);
  }
  .code {
    position: absolute;
    left: 0;
    bottom: calc(100% + 0.4rem);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--ash);
    opacity: var(--explode);
  }
  .lit .code {
    color: var(--data);
  }

  .steps {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .step {
    min-height: 62vh;
    display: grid;
    align-content: center;
    padding-left: var(--space-4);
    border-left: 1px solid var(--seam);
    transition: border-color 400ms var(--ease-out);
  }
  .step.current {
    border-left-color: var(--data);
  }
  .step:first-child {
    min-height: 72vh;
  }
  .step:last-child {
    min-height: 80vh;
  }
  h3 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: var(--step-2);
    line-height: 1.2;
    margin: 0 0 var(--space-3);
  }
  h3 .label {
    display: block;
    margin-bottom: var(--space-2);
    color: var(--data);
  }
  .step p {
    font-family: var(--font-serif);
    margin: 0 0 1em;
    max-width: 30rem;
    color: var(--parchment);
  }
  .step p + p {
    color: var(--ash);
  }

  /* Phone: the stack rides at the top while the steps scroll beneath it. */
  @media (max-width: 52rem) {
    .exploded {
      grid-template-columns: 1fr;
      gap: 0;
      --gap: 2.1rem;
      --shrink: 0.04;
    }
    .stage {
      top: 0;
      height: 44svh;
      z-index: 1;
      background: linear-gradient(var(--soot) 82%, transparent);
      padding: var(--space-4) var(--space-5) var(--space-5);
    }
    .step,
    .step:first-child,
    .step:last-child {
      min-height: 56svh;
    }
  }
</style>
