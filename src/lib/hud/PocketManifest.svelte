<script lang="ts">
  // The manifest on small screens, where the armrest hologram falls outside a
  // narrow window: a button at the foot of the view that opens the full list
  // as a sheet. Choosing a row locks its target at once (the list is already
  // an explicit choice); focusing one acquires it, as on the hologram.
  import { fly } from 'svelte/transition';
  import { quintOut } from 'svelte/easing';
  import { prefersReducedMotion } from 'svelte/motion';
  import { resolve } from '$app/paths';
  import type { Entry } from '$lib/content/types';
  import { acquire, unacquire } from '$lib/scene/select/selection.svelte';

  let { entries, onselect }: { entries: Entry[]; onselect: (slug: string) => void } = $props();

  let open = $state(false);
  let toggle = $state<HTMLButtonElement>();

  function choose(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    open = false;
    onselect(slug);
  }

  function close() {
    open = false;
    toggle?.focus({ preventScroll: true });
  }

  /** Focus the first row as the list opens. */
  const focusFirst = (list: HTMLElement) => list.querySelector<HTMLElement>('a')?.focus();

  const rise = (node: Element) =>
    fly(node, { y: 48, duration: prefersReducedMotion.current ? 0 : 300, easing: quintOut });
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && close()} />

{#if open}
  <nav class="list" aria-label="Manifest" transition:rise {@attach focusFirst}>
    <ol>
      {#each entries as entry (entry.slug)}
        <li>
          <a
            href={resolve('/manifest/[slug]', { slug: entry.slug })}
            onclick={(e) => choose(e, entry.slug)}
            onfocus={() => acquire(entry.slug)}
            onblur={() => unacquire(entry.slug)}
          >
            <span class="label">{entry.kind}</span>
            <span class="title">{entry.title}</span>
          </a>
        </li>
      {/each}
    </ol>
    <a class="label text" href={resolve('/manifest')}>Text version</a>
  </nav>
{/if}
<button
  bind:this={toggle}
  class="label toggle"
  aria-expanded={open}
  onclick={() => (open ? close() : (open = true))}
>
  Manifest · {entries.length} aboard
  <span class={['chevron', { open }]} aria-hidden="true"></span>
</button>

<style>
  .toggle {
    position: fixed;
    z-index: 2;
    left: 50%;
    bottom: calc(var(--space-4) + env(safe-area-inset-bottom));
    translate: -50% 0;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 2.75rem;
    padding: 0 1.1rem;
    white-space: nowrap;
    color: var(--data);
    background: color-mix(in oklab, var(--bg) 80%, transparent);
    border: 1px solid color-mix(in oklab, var(--data) 40%, transparent);
    border-radius: 999px;
    backdrop-filter: blur(8px);
    cursor: pointer;
  }
  .chevron {
    width: 0.45rem;
    height: 0.45rem;
    border: solid currentColor;
    border-width: 1.5px 1.5px 0 0;
    rotate: -45deg;
    translate: 0 0.12rem;
    transition: rotate 220ms var(--ease-out);
  }
  .chevron.open {
    rotate: 135deg;
    translate: 0 -0.1rem;
  }
  .list {
    position: fixed;
    z-index: 2;
    left: var(--space-3);
    right: var(--space-3);
    bottom: calc(var(--space-4) + 2.75rem + var(--space-2) + env(safe-area-inset-bottom));
    max-height: 62dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-2);
    background: color-mix(in oklab, var(--bg) 90%, transparent);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 1rem 2.5rem rgb(0 0 0 / 0.6);
    backdrop-filter: blur(10px);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  a {
    display: grid;
    gap: 0.15rem;
    min-height: 2.75rem;
    padding: 0.55rem 0.75rem;
    color: var(--ink);
    text-decoration: none;
    border-radius: 8px;
  }
  a:active,
  a:focus-visible {
    background: color-mix(in oklab, var(--data) 12%, transparent);
  }
  .title {
    font-size: var(--step-0);
    line-height: 1.3;
  }
  .text {
    display: block;
    min-height: auto;
    padding: 0.6rem 0.75rem 0.4rem;
    color: var(--ink-dim);
  }
  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }
</style>
