<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
</script>

<main>
  <p class="label">{page.status}</p>
  <h1>Lost in space.</h1>
  <p><a href={resolve('/')}>Back to the ship</a> · <a href={resolve('/manifest')}>Manifest</a></p>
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
  }
</style>
