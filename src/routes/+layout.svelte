<script lang="ts">
  import '../app.css';
  import { rootStyle } from '$lib/theme/tokens';

  let { children } = $props();
</script>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- static CSS built from our own tokens -->
  {@html `<style>${rootStyle}</style>`}
  <title>Koray Kachar</title>
  <meta
    name="description"
    content="Aerospace engineer working on robots, satellites and simulation."
  />
</svelte:head>

{@render children()}
