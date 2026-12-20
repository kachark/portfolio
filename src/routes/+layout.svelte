<script lang="ts">
  import '../app.css';

  let { children } = $props();
</script>

<svelte:head>
  <title>Koray Kachar</title>
  <meta
    name="description"
    content="Aerospace engineer working on robots, satellites and simulation."
  />
</svelte:head>

{@render children()}
