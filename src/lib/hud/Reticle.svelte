<script lang="ts">
  // The target reticle, drawn over the canvas from the Tracker's fixes.
  //
  // Acquired (a preview): thin brackets close in on the target, with a tag:
  // designation, title, live range. Locked: the brackets firm up with one
  // pulse and the tag shortens to designation and range (the panel has the
  // rest). A target out of the window, or behind the reading panel, collapses
  // to an edge marker on the rim pointing where it is; one that has passed
  // by, or is not outside yet, reads BEYOND VIEW. Cabin items read ABOARD
  // (and only leave the frame on narrow screens).
  import { fade } from 'svelte/transition';
  import type { Entry } from '$lib/content/types';
  import { designation } from '$lib/scene/select/selection.svelte';
  import { edgeMark, inside, type Rect, type Safe } from '$lib/scene/select/screen';
  import type { Fix } from '$lib/scene/select/track.svelte';

  let {
    acquired,
    locked,
    entries,
    cover,
    head,
    hint,
    touch,
    onopen
  }: {
    acquired: Fix | null;
    locked: Fix | null;
    entries: Entry[];
    /** The reading panel, if open: targets behind it count as out of view. */
    cover: Rect | null;
    /** px the phone masthead takes off the top of the view (0 elsewhere). */
    head: number;
    /** A target tagged for the first-visit hint ("select to open"). */
    hint: string | null;
    /** Touch input: the acquire tag carries an Open button. */
    touch: boolean;
    onopen: (slug: string) => void;
  } = $props();

  /** px the tag sits above (or below) the brackets. */
  const TAG_GAP = 8;
  /** px kept clear of the window's edges (and the panel's) by markers. */
  const RIM = 16;
  /** px of room the tag needs above the box before it flips below. */
  const TAG_ROOM = 76;
  /** px of room the tag needs right of the box's left edge before it hangs left. */
  const TAG_REACH = 280;

  let width = $state(0);
  let height = $state(0);
  const view = $derived({ x: width / 2, y: height / 2 });
  const safe = $derived<Safe>({
    left: RIM,
    top: head + RIM,
    right: width - RIM,
    bottom: height - RIM
  });
  /** The panel grown by the rim: markers and brackets stay this far off it. */
  const covered = $derived<Safe | null>(
    cover && {
      left: cover.x - RIM,
      top: cover.y - RIM,
      right: cover.x + cover.w + RIM,
      bottom: cover.y + cover.h + RIM
    }
  );
  /**
   * The safe area cut back to the panel's open side: left of a docked panel,
   * above a bottom sheet. Markers that would land on the panel go here.
   */
  const beside = $derived<Safe | null>(
    covered &&
      (covered.left > view.x ? { ...safe, right: covered.left } : { ...safe, bottom: covered.top })
  );
  const visible = (p: { x: number; y: number }) =>
    inside(p, safe) && !(covered && inside(p, covered));

  const readout = (fix: Fix) =>
    fix.aboard ? 'ABOARD' : fix.present ? `RNG ${fix.range.toFixed(1)} KM` : 'BEYOND VIEW';

  /** What to draw for one target: brackets on it, or a marker on the rim. */
  type Mark = {
    fix: Fix;
    entry: Entry;
    state: 'acquire' | 'lock';
    tgt: string;
    readout: string;
    /** Brackets on the target; the tag flips below or hangs left when there's no room. */
    box: { below: boolean; left: boolean } | null;
    /** Otherwise, a marker on the rim (angle null: not seen yet, no bearing). */
    edge: { x: number; y: number; angle: number | null; right: boolean; low: boolean } | null;
  };

  function mark(fix: Fix, state: Mark['state']): Mark[] {
    const entry = entries.find((e) => e.slug === fix.slug);
    if (!entry) return [];
    const base = {
      fix,
      entry,
      state,
      tgt: designation(entry.order, entry.object),
      readout: readout(fix)
    };
    const onTarget = fix.present && !fix.behind && !!fix.centre && visible(fix.centre);
    if (onTarget) {
      const below = fix.box.y - safe.top < TAG_ROOM;
      const left = fix.box.x + TAG_REACH > (beside ?? safe).right;
      return [{ ...base, box: { below, left }, edge: null }];
    }
    const { centre, behind } = fix;
    let rim = centre ? edgeMark(centre, behind, safe, view) : null;
    if (centre && rim && beside && covered && inside(rim.at, covered))
      rim = edgeMark(centre, behind, beside, view);
    const at = rim?.at ?? { x: view.x, y: safe.top };
    return [
      {
        ...base,
        box: null,
        edge: { ...at, angle: rim?.angle ?? null, right: at.x > view.x + 1, low: at.y > view.y + 1 }
      }
    ];
  }

  const marks = $derived([
    ...(locked ? mark(locked, 'lock') : []),
    ...(acquired ? mark(acquired, 'acquire') : [])
  ]);
</script>

<!-- Visual only: the manifest is the accessible path to every target, and the
     page announces locks. The Open button is for fingers, not for focus. -->
<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

<div class="reticle" aria-hidden="true">
  {#each marks as { fix, entry, state, tgt, readout, box, edge } (fix.slug)}
    {#if box}
      <div
        class={['box', state]}
        style:transform="translate({fix.box.x}px, {fix.box.y}px)"
        style:width="{fix.box.w}px"
        style:height="{fix.box.h}px"
        transition:fade={{ duration: 140 }}
      >
        <div class="brackets">
          <i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>
        </div>
        <div class={['tag', { below: box.below, left: box.left }]} style:--gap="{TAG_GAP}px">
          <p class="tgt">
            {tgt}{#if state === 'lock'}<span>{` · ${readout}`}</span>{/if}
          </p>
          {#if state === 'acquire'}
            <p class="title">{entry.title}</p>
            <p class="tgt dim">
              {readout}{#if hint === fix.slug}<span class="cue">
                  {` · ${touch ? 'tap' : 'select'} to open`}
                </span>{/if}
            </p>
            {#if touch}
              <button class="open" tabindex="-1" onclick={() => onopen(fix.slug)}>
                Open <span aria-hidden="true">›</span>
              </button>
            {/if}
          {/if}
        </div>
      </div>
    {:else if edge}
      <div
        class={[
          'edge',
          state,
          {
            right: edge.right,
            low: edge.low,
            lost: !fix.present,
            unplaced: edge.angle === null
          }
        ]}
        style:transform="translate({edge.x}px, {edge.y}px)"
        transition:fade={{ duration: 200 }}
      >
        {#if edge.angle !== null}
          <i class="chevron" style:rotate="{edge.angle}rad"></i>
        {/if}
        <p class="tgt">{tgt} · {readout}</p>
      </div>
    {/if}
  {/each}
</div>

<style>
  .reticle {
    --c: var(--signal);
    --ease: var(--ease-out);
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 1;
    font-family: var(--font-mono);
  }
  .box,
  .edge {
    position: absolute;
    left: 0;
    top: 0;
    will-change: transform;
  }

  /* Brackets close in on the target as it is acquired, then hold. */
  .brackets {
    position: absolute;
    inset: 0;
    animation: close-in 200ms var(--ease) both;
  }
  .lock .brackets {
    animation: pulse 280ms var(--ease);
  }
  @keyframes close-in {
    from {
      scale: 1.3;
      opacity: 0;
    }
  }
  /* One beat as the lock commits. */
  @keyframes pulse {
    45% {
      scale: 1.07;
    }
  }
  i {
    --arm: clamp(8px, 22%, 20px);
    --stroke: 1px;
    position: absolute;
    width: var(--arm);
    height: var(--arm);
    border: 0 solid var(--c);
    transition: border-width 200ms var(--ease);
    /* A dark keyline under the glow keeps the brackets legible on the lit limb. */
    filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.9))
      drop-shadow(0 0 3px color-mix(in oklab, var(--c) 45%, transparent));
  }
  .lock i {
    --stroke: 2.5px;
  }
  .tl {
    left: 0;
    top: 0;
    border-width: var(--stroke) 0 0 var(--stroke);
  }
  .tr {
    right: 0;
    top: 0;
    border-width: var(--stroke) var(--stroke) 0 0;
  }
  .bl {
    left: 0;
    bottom: 0;
    border-width: 0 0 var(--stroke) var(--stroke);
  }
  .br {
    right: 0;
    bottom: 0;
    border-width: 0 var(--stroke) var(--stroke) 0;
  }

  .tag {
    position: absolute;
    left: 0;
    bottom: calc(100% + var(--gap));
    display: grid;
    gap: 0.3rem;
    justify-items: start;
    padding: 0.4rem 0.6rem 0.45rem;
    white-space: nowrap;
    background: rgb(0 0 0 / 0.72);
    border-left: 1px solid var(--c);
    backdrop-filter: blur(6px);
    animation: tag-in 220ms 60ms var(--ease) both;
  }
  .lock .tag {
    border-left-width: 2.5px;
  }
  .tag.below {
    bottom: auto;
    top: calc(100% + var(--gap));
  }
  .tag.left {
    left: auto;
    right: 0;
    justify-items: end;
    border-left: 0;
    border-right: 1px solid var(--c);
  }
  .lock .tag.left {
    border-right-width: 2.5px;
  }
  @keyframes tag-in {
    from {
      opacity: 0;
      translate: -4px 0;
    }
  }
  p {
    margin: 0;
    line-height: 1;
  }
  .tgt {
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: 0.1em;
    color: var(--c);
    font-variant-numeric: tabular-nums;
  }
  .tgt.dim {
    color: color-mix(in oklab, var(--c) 70%, var(--ink-dim));
  }
  .cue {
    color: var(--ink);
  }
  .title {
    font-family: var(--font-sans);
    font-size: var(--step--1);
    font-weight: 500;
    line-height: 1.2;
    color: var(--ink);
    letter-spacing: 0;
  }
  .open {
    pointer-events: auto;
    min-height: 44px;
    margin: 0.15rem 0 -0.15rem;
    padding: 0 0.9rem;
    font: inherit;
    font-size: 0.75rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--bg);
    background: var(--c);
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }

  /* Edge marker: a chevron on the rim pointing at the target, its label inboard. */
  .edge {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    translate: 0 -50%;
  }
  .edge.right {
    flex-direction: row-reverse;
    translate: -100% -50%;
  }
  .edge.low {
    translate: 0 -100%;
  }
  .edge.right.low {
    translate: -100% -100%;
  }
  .edge .tgt {
    padding: 0.35rem 0.5rem;
    background: rgb(0 0 0 / 0.72);
    backdrop-filter: blur(6px);
  }
  /* No bearing yet: top centre, where a narrow window needs the label centred to fit. */
  @media (max-width: 43.75rem) {
    .edge.unplaced {
      translate: -50% -50%;
    }
  }
  .edge.acquire {
    opacity: 0.75;
  }
  .edge.lost .tgt {
    color: color-mix(in oklab, var(--c) 55%, var(--ink-dim));
  }
  .chevron {
    position: relative;
    width: 10px;
    height: 10px;
    border-width: 2px 2px 0 0;
    /* The border corner points right at 0 rad; rotate turns it to the bearing. */
    transform: rotate(45deg);
    transform-origin: center;
    filter: drop-shadow(0 0 1px rgb(0 0 0 / 0.9));
  }

  @media (prefers-reduced-motion: reduce) {
    .brackets,
    .lock .brackets,
    .tag {
      animation: none;
    }
    i {
      transition: none;
    }
  }
</style>
