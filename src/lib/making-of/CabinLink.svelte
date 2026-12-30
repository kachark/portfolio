<script lang="ts">
  // A quiet way from the cabin to /making-of: a mono caption in the top-right
  // corner, mirroring the planet readout top-left. It only brightens when
  // pointed at or focused, so it never competes with the window. On phones it
  // takes its place in the masthead (hud/Identity), finger-sized and, with no
  // hover to brighten it, a step lighter.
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
  @media (max-width: 43.75rem), (max-height: 30rem) and (pointer: coarse) {
    a {
      position: static;
      line-height: 2.75rem;
      white-space: nowrap;
      color: var(--ink-dim);
      pointer-events: auto;
    }
  }
</style>
