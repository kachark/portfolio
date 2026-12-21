<script lang="ts">
  // The lo-fi site: everything the ship shows, as plain text.
  import { resolve } from '$app/paths';
  import { entries } from '$lib/content';
</script>

<svelte:head>
  <title>Manifest — Koray Kachar</title>
</svelte:head>

<main>
  <header>
    <p class="label">Manifest · text version</p>
    <h1>Koray Kachar</h1>
    <p class="intro">
      Aerospace engineer. I build tools for robots at Boston Dynamics, and before that worked on
      satellite connectivity at Apple. I like simulation, optimal transport and data visualization.
    </p>
    <nav class="label">
      <a href={resolve('/')}>Board the ship →</a>
      <a href={resolve('/making-of')}>How it was made</a>
      <a href="https://github.com/kachark" target="_blank" rel="noopener noreferrer">
        GitHub<span class="visually-hidden"> (opens in a new tab)</span>
      </a>
      <a href="https://www.linkedin.com/in/koray-kachar/" target="_blank" rel="noopener noreferrer">
        LinkedIn<span class="visually-hidden"> (opens in a new tab)</span>
      </a>
    </nav>
  </header>

  <ol class="entries">
    {#each entries as entry (entry.slug)}
      <li>
        <a href={resolve('/manifest/[slug]', { slug: entry.slug })}>
          <span class="label">{entry.kind}{entry.period ? ` · ${entry.period}` : ''}</span>
          <span class="title">{entry.title}</span>
          <span class="summary">{entry.summary}</span>
        </a>
      </li>
    {/each}
  </ol>
</main>

<style>
  main {
    max-width: 44rem;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
  }
  h1 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: var(--step-3);
    letter-spacing: -0.015em;
    margin: var(--space-2) 0 var(--space-3);
  }
  .intro {
    font-family: var(--font-serif);
    font-size: var(--step-1);
    line-height: 1.5;
    color: var(--ink);
    max-width: 34rem;
    margin: 0 0 var(--space-4);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
  }
  .entries {
    list-style: none;
    padding: 0;
    margin: var(--space-6) 0 0;
    border-top: 1px solid var(--line);
  }
  .entries a {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--line);
    text-decoration: none;
  }
  .title {
    font-family: var(--font-serif);
    font-size: var(--step-1);
  }
  .entries a:hover .title {
    color: var(--accent);
  }
  .summary {
    color: var(--ink-dim);
  }
</style>
