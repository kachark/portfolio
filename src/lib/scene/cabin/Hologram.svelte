<script lang="ts">
  // The manifest, projected from an emitter puck on the desk: a pale sheet of
  // light with real (crisp, focusable) HTML on it. Hovering a row highlights
  // the matching object outside; choosing one selects it.
  //
  // The sheet is tilted in 3D, and WebKit hit-tests 3D-transformed DOM in the
  // wrong place. So the pointer goes to an invisible plane the size of the
  // sheet (raycast by Threlte), mapped to the rows by their layout boxes; the
  // DOM keeps focus, keyboard and screen readers, but takes no pointer input.
  import { T, useTask } from '@threlte/core';
  import { HTML, type IntersectionEvent } from '@threlte/extras';
  import { AdditiveBlending, DoubleSide } from 'three';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Entry } from '$lib/content/types';
  import { ship } from '../hover.svelte';
  import { EMITTER_POSITION } from './layout';

  let { entries, onselect }: { entries: Entry[]; onselect: (slug: string) => void } = $props();

  const LIFT = 0.3; // top of the beam, where the sheet's bottom edge sits
  const SCALE = 0.07;
  const UNIT = SCALE * 0.025; // scene units per css px of the sheet (Threlte <HTML transform>)
  let t = $state(0);
  useTask((dt) => (t += dt));

  let sheet = $state<HTMLElement>();
  let w = $state(0);
  let h = $state(0);
  let pointed = $state<string | null>(null);

  function choose(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onselect(slug);
  }

  /** The row (its data-row: a slug, or 'text') at a point on the sheet, in css px. */
  function rowAt(x: number, y: number): string | null {
    if (!sheet) return null;
    for (const a of sheet.querySelectorAll<HTMLElement>('[data-row]')) {
      let top = 0;
      let left = 0;
      for (let n: HTMLElement | null = a; n && n !== sheet; n = n.offsetParent as HTMLElement) {
        top += n.offsetTop;
        left += n.offsetLeft;
      }
      if (x >= left && x <= left + a.offsetWidth && y >= top && y <= top + a.offsetHeight)
        return a.dataset.row ?? null;
    }
    return null;
  }

  function point(e: IntersectionEvent<PointerEvent>) {
    e.stopPropagation();
    const uv = e.uv;
    const row = uv ? rowAt(uv.x * w, (1 - uv.y) * h) : null;
    if (row === pointed) return;
    pointed = row;
    ship.hovered = row && row !== 'text' ? row : null;
    document.body.style.cursor = row ? 'pointer' : '';
  }
  function leave() {
    pointed = null;
    ship.hovered = null;
    document.body.style.cursor = '';
  }
  function press(e: IntersectionEvent<MouseEvent>) {
    e.stopPropagation();
    if (!pointed) return;
    if (pointed === 'text') goto(resolve('/manifest'));
    else onselect(pointed);
  }
</script>

<T.Group position={EMITTER_POSITION.toArray()} rotation.y={0.28}>
  <!-- Emitter puck -->
  <T.Mesh position.y={0.02}>
    <T.CylinderGeometry args={[0.11, 0.13, 0.04, 48]} />
    <T.MeshStandardMaterial color="#2a2f37" roughness={0.35} metalness={0.85} />
  </T.Mesh>
  <T.Mesh position.y={0.041} rotation.x={-Math.PI / 2}>
    <T.CircleGeometry args={[0.07, 48]} />
    <T.MeshBasicMaterial color="#9cc3e6" toneMapped={false} />
  </T.Mesh>

  <!-- Projection: a soft beam widening up to the sheet -->
  <T.Mesh position.y={(LIFT + 0.04) / 2}>
    <T.CylinderGeometry args={[0.3, 0.06, LIFT - 0.04, 48, 1, true]} />
    <T.MeshBasicMaterial
      color="#9cc3e6"
      transparent
      opacity={0.05}
      blending={AdditiveBlending}
      depthWrite={false}
      side={DoubleSide}
    />
  </T.Mesh>

  <!-- Pointer target: exactly the sheet (see the note at the top). -->
  {#if w && h}
    <T.Mesh
      position={[0, LIFT + (h * UNIT) / 2, 0]}
      onpointermove={point}
      onpointerleave={leave}
      onclick={press}
    >
      <T.PlaneGeometry args={[w * UNIT, h * UNIT]} />
      <T.MeshBasicMaterial visible={false} />
    </T.Mesh>
  {/if}

  <HTML transform position.y={LIFT} scale={SCALE} pointerEvents="none">
    <!-- Threlte centres transformed HTML on its position; lift the sheet by half its height so its bottom edge stands on the beam. -->
    <div class="anchor">
      <nav
        bind:this={sheet}
        bind:offsetWidth={w}
        bind:offsetHeight={h}
        class="holo"
        style:--boot={Math.min(1, t / 0.9)}
        aria-label="Manifest"
      >
        <p class="head">Manifest · {entries.length} aboard</p>
        <ol>
          {#each entries as entry (entry.slug)}
            <li>
              <a
                href={resolve('/manifest/[slug]', { slug: entry.slug })}
                data-row={entry.slug}
                class={{ lit: ship.hovered === entry.slug }}
                onclick={(e) => choose(e, entry.slug)}
                onfocus={() => (ship.hovered = entry.slug)}
                onblur={() => (ship.hovered = null)}
              >
                <span class="kind">{entry.kind}</span>
                <span>{entry.title}</span>
              </a>
            </li>
          {/each}
        </ol>
        <a
          class={['foot', { lit: pointed === 'text' }]}
          data-row="text"
          href={resolve('/manifest')}
        >
          Text version
        </a>
      </nav>
    </div>
  </HTML>
</T.Group>

<style>
  .anchor {
    transform: translateY(-50%);
  }
  .holo {
    position: relative;
    width: 21rem;
    padding: 1rem 1.1rem 0.9rem;
    color: #d7ecff;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    letter-spacing: 0.03em;
    background:
      repeating-linear-gradient(0deg, rgb(156 195 230 / 0.06) 0 1px, transparent 1px 3px),
      linear-gradient(180deg, rgb(156 195 230 / 0.1), rgb(156 195 230 / 0.03));
    border: 1px solid rgb(156 195 230 / 0.35);
    border-radius: 3px;
    box-shadow:
      0 0 1.5rem rgb(156 195 230 / 0.18),
      inset 0 0 1.5rem rgb(156 195 230 / 0.08);
    text-shadow: 0 0 0.5rem rgb(156 195 230 / 0.55);
    opacity: calc(0.25 + 0.75 * var(--boot));
    clip-path: inset(calc((1 - var(--boot)) * 50%) 0);
    user-select: none;
  }
  .head {
    margin: 0 0 0.6rem;
    text-transform: uppercase;
    color: #9cc3e6;
  }
  ol {
    list-style: none;
    margin: 0 0 0.7rem;
    padding: 0;
    display: grid;
    gap: 0.15rem;
  }
  a {
    display: grid;
    grid-template-columns: 5.5rem 1fr;
    gap: 0.5rem;
    padding: 0.3rem 0.4rem;
    color: inherit;
    text-decoration: none;
    border-radius: 2px;
  }
  a:focus-visible,
  a.lit {
    background: rgb(156 195 230 / 0.16);
    color: #fff;
  }
  .kind {
    color: #8fb3d6;
    text-transform: uppercase;
  }
  .foot {
    display: inline-block;
    padding: 0.2rem 0.4rem;
    color: #8fb3d6;
    text-transform: uppercase;
  }
  @media (prefers-reduced-motion: reduce) {
    .holo {
      opacity: 1;
      clip-path: none;
    }
  }
</style>
