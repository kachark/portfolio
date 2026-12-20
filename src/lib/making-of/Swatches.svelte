<script lang="ts">
  // The cabin palette straight from tokens.ts, and the four data colours
  // with the one in use marked. Hex values are shown because they are real.
  import { cabin, dataColor } from '$lib/theme/tokens';
  import { PLANET_KINDS, type PlanetKind } from '$lib/scene/planet/params';
  import { design } from '$lib/content/making-of/copy';

  let { kind }: { kind: PlanetKind } = $props();

  // pothos is reserved for a plant that isn't in the scene yet.
  const room = Object.entries(cabin).filter(([name]) => name in design.swatchNotes);
</script>

<div class="swatches">
  <ul class="room" aria-label="Cabin palette">
    {#each room as [name, hex] (name)}
      <li>
        <span class="chip" style:background={hex}></span>
        <span class="name">{name}</span>
        <span class="note">{design.swatchNotes[name]}</span>
        <code>{hex}</code>
      </li>
    {/each}
  </ul>

  <ul class="data" aria-label="Data colour per planet type">
    {#each PLANET_KINDS as k (k)}
      <li class:current={k === kind} aria-current={k === kind ? 'true' : undefined}>
        <span class="chip" style:background={dataColor[k]}></span>
        <span class="name">{k.replace('-', ' ')}</span>
        <span class="note">{design.dataNotes[k]}</span>
        <code>{dataColor[k]}</code>
      </li>
    {/each}
  </ul>
</div>

<style>
  .swatches {
    display: grid;
    gap: var(--space-5);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 1px;
    background: var(--seam);
    border: 1px solid var(--seam);
  }
  .room {
    grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  }
  .data {
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  }
  li {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0 var(--space-2);
    padding: var(--space-3);
    background: var(--soot);
    font-size: var(--step--1);
  }
  .chip {
    grid-row: span 3;
    width: 1.1rem;
    height: 2.75rem;
    outline: 1px solid color-mix(in oklab, var(--parchment) 14%, transparent);
  }
  .name {
    font-family: var(--font-mono);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--parchment);
  }
  .note {
    color: var(--ash);
  }
  code {
    font-family: var(--font-mono);
    color: var(--ash);
    font-size: 0.75rem;
  }
  .data li {
    transition: background-color 400ms var(--ease-out);
  }
  .data .current {
    background: var(--umber);
  }
  .data .current .name {
    color: var(--data);
  }
  .data .current .name::after {
    content: ' ◂ now';
  }
</style>
