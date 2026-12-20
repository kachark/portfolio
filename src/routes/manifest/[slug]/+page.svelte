<script lang="ts">
  import { resolve } from '$app/paths';
  import EntryView from '$lib/components/EntryView.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>{data.title} — Koray Kachar</title>
</svelte:head>

<main>
  <nav class="label"><a href={resolve('/manifest')}>← Manifest</a></nav>
  <EntryView slug={data.slug} />
</main>

<style>
  main {
    max-width: 44rem;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
  }
  nav {
    margin-bottom: var(--space-5);
  }
</style>
