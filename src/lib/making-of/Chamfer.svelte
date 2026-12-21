<script lang="ts">
  // A panel with two chamfered corners and a hairline that follows the cut
  // (DL rule: chamfer, don't round). The hairline is the outer layer showing
  // 1px around the inner one, since a border would not follow a clip-path.
  // Not for focusable elements: the clip would cut off their focus ring.
  import type { Snippet } from 'svelte';

  let {
    tag = 'div',
    accent = false,
    children
  }: { tag?: 'div' | 'li' | 'article'; accent?: boolean; children: Snippet } = $props();
</script>

<svelte:element this={tag} class={['chamfer', { accent }]}>
  <div class="inner">{@render children()}</div>
</svelte:element>

<style>
  .chamfer {
    --cut: 0.9rem;
    --shape: polygon(
      var(--cut) 0,
      100% 0,
      100% calc(100% - var(--cut)),
      calc(100% - var(--cut)) 100%,
      0 100%,
      0 var(--cut)
    );
    padding: 1px;
    background: var(--seam);
    clip-path: var(--shape);
  }
  .accent {
    background: linear-gradient(135deg, var(--data), var(--seam) 45%);
  }
  .inner {
    height: 100%;
    padding: var(--space-4);
    background: var(--umber);
    clip-path: var(--shape);
  }
</style>
