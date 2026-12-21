<script lang="ts">
  // A quiet way from the cabin to /making-of: a mono caption in the top-right
  // corner, mirroring the planet readout top-left. It only brightens when
  // pointed at or focused, so it never competes with the window.
  import { resolve } from '$app/paths';
</script>

<a class="label" href={resolve('/making-of')}>How this was made</a>

<style>
  a {
    position: fixed;
    top: var(--space-4);
    right: var(--space-4);
    z-index: 1;
    color: var(--ink-faint);
    text-decoration: none;
    transition: color 200ms var(--ease-out);
  }
  a:hover,
  a:focus-visible {
    color: var(--ink);
  }
</style>
