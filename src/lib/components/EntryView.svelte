<script lang="ts">
  // One manifest entry. Used by its own page and by the in-ship panel.
  import { getEntry } from '$lib/content';

  let { slug }: { slug: string } = $props();

  const found = $derived(getEntry(slug));
  const entry = $derived(found?.entry);
  const Body = $derived(found?.body);
</script>

{#if entry && Body}
  <article>
    <header>
      <p class="label">
        {entry.kind}{entry.org ? ` · ${entry.org}` : ''}{entry.period ? ` · ${entry.period}` : ''}
      </p>
      <h1>{entry.title}</h1>
    </header>
    <div class="prose"><Body /></div>
    {#if entry.links?.length}
      <ul class="links">
        {#each entry.links as link (link.href)}
          <li>
            <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external links -->
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label} ↗<span class="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </article>
{/if}

<style>
  h1 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: var(--step-3);
    line-height: 1.1;
    letter-spacing: -0.015em;
    margin: var(--space-2) 0 var(--space-5);
    max-width: 22ch;
    text-wrap: balance;
  }
  .links {
    list-style: none;
    padding: 0;
    margin: var(--space-5) 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    font-family: var(--font-mono);
    font-size: var(--step--1);
  }
</style>
