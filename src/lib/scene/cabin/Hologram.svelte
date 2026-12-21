<script lang="ts">
  // The manifest, projected from an emitter puck in the armrest: a pale sheet of
  // light with real (crisp, focusable) HTML on it. Hovering or focusing a row
  // acquires its target (the reticle frames it, or points to where it is);
  // choosing one locks it. Up and Down move between rows.
  //
  // The sheet is tilted in 3D, and WebKit hit-tests 3D-transformed DOM in the
  // wrong place. So the pointer goes to an invisible plane the size of the
  // sheet (raycast by Threlte), mapped to the rows by their layout boxes; the
  // DOM keeps focus, keyboard and screen readers, but takes no pointer input.
  import { T } from '@threlte/core';
  import { HTML, useCursor, type IntersectionEvent } from '@threlte/extras';
  import { AdditiveBlending, Float32BufferAttribute, PlaneGeometry } from 'three';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Entry } from '$lib/content/types';
  import { glow } from '../grade/glow';
  import { visit } from '$lib/hud/visit.svelte';
  import { acquire, press as pressTarget, selection, unacquire } from '../select/selection.svelte';
  import { EMITTER_POSITION } from './layout';

  let {
    entries,
    color,
    onselect
  }: {
    entries: Entry[];
    /** The projected-data colour (the planet's data colour). */
    color: string;
    onselect: (slug: string) => void;
  } = $props();

  const LENS_Y = 0.041;
  const INBOARD = 0.018;
  const LIFT = 0.19; // top of the beam, where the sheet's bottom edge sits
  const SCALE = 0.062;
  const UNIT = SCALE * 0.025; // scene units per css px of the sheet (Threlte <HTML transform>)
  const cursor = useCursor();

  let sheet = $state<HTMLElement>();
  let w = $state(0);
  let h = $state(0);
  let pointed = $state<string | null>(null);

  // A fan of light in the plane of the projection. Its top spans the
  // measured sheet, while the lower edge stays centred on the lens.
  function projection(width: number) {
    const lensRadius = 0.055;
    const columns = 96;
    const geometry = new PlaneGeometry(1, 1, columns, 1);
    const positions = geometry.getAttribute('position');
    const rgba = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i) * 2;
      const top = positions.getY(i) > 0;
      positions.setXYZ(i, top ? INBOARD + (x * width) / 2 : x * lensRadius, top ? LIFT : LENS_Y, 0);
      // Bright outer rays and a central shaft fall off toward the sheet.
      const intensity = 0.023 + 0.14 * x ** 48 + 0.045 * Math.exp(-36 * x * x);
      rgba.push(1, 1, 1, top ? intensity * 0.34 : intensity);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(rgba, 4));
    return geometry;
  }

  const beam = $derived(projection(w * UNIT));
  $effect(() => {
    const geometry = beam;
    return () => geometry.dispose();
  });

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

  const rowUnder = (e: IntersectionEvent<PointerEvent | MouseEvent>) =>
    e.uv ? rowAt(e.uv.x * w, (1 - e.uv.y) * h) : null;

  function point(e: IntersectionEvent<PointerEvent>) {
    e.stopPropagation();
    const row = rowUnder(e);
    if (row === pointed) return;
    if (row && !pointed) cursor.onPointerEnter();
    if (!row && pointed) cursor.onPointerLeave();
    if (pointed && pointed !== 'text') unacquire(pointed);
    pointed = row;
    if (row && row !== 'text') acquire(row);
  }
  function leave() {
    if (pointed && pointed !== 'text') unacquire(pointed);
    pointed = null;
    cursor.onPointerLeave();
  }
  // From the row under the press itself: a tap brings no pointer move first.
  function press(e: IntersectionEvent<MouseEvent>) {
    e.stopPropagation();
    const row = rowUnder(e);
    if (row === 'text') goto(resolve('/manifest'));
    else if (row) pressTarget(row, onselect);
  }

  /** Up and Down step through the rows (focus acquires; Enter locks). */
  function step(e: KeyboardEvent & { currentTarget: HTMLAnchorElement }) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = [...(sheet?.querySelectorAll<HTMLElement>('a[data-row]') ?? [])];
    const at = rows.indexOf(e.currentTarget);
    if (at < 0) return;
    e.preventDefault();
    const next = (at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
    rows[next].focus({ preventScroll: true });
  }
</script>

<T.Group position={EMITTER_POSITION.toArray()} rotation.y={0.4}>
  <!-- Emitter puck -->
  <T.Mesh position.y={0.02}>
    <T.CylinderGeometry args={[0.11, 0.13, 0.04, 48]} />
    <T.MeshStandardMaterial color="#2a2f37" roughness={0.35} metalness={0.85} />
  </T.Mesh>
  <T.Mesh position.y={LENS_Y} rotation.x={-Math.PI / 2} oncreate={glow}>
    <T.CircleGeometry args={[0.07, 48]} />
    <T.MeshBasicMaterial {color} toneMapped={false} />
  </T.Mesh>

  {#if w}
    <T.Mesh geometry={beam} oncreate={glow}>
      <T.MeshBasicMaterial
        {color}
        vertexColors
        transparent
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </T.Mesh>
  {/if}

  <T.Group position={[INBOARD, LIFT, 0]}>
    <!-- Pointer target: exactly the sheet (see the note at the top). -->
    {#if w && h}
      <T.Mesh
        position.y={(h * UNIT) / 2}
        onpointermove={point}
        onpointerleave={leave}
        onclick={press}
      >
        <T.PlaneGeometry args={[w * UNIT, h * UNIT]} />
        <T.MeshBasicMaterial visible={false} />
      </T.Mesh>
    {/if}

    <HTML transform scale={SCALE} pointerEvents="none">
      <!-- Threlte centres transformed HTML on its position; lift the sheet by half its height so its bottom edge stands on the beam. -->
      <div class="anchor">
        <nav
          bind:this={sheet}
          bind:offsetWidth={w}
          bind:offsetHeight={h}
          class="holo"
          style:--data={color}
          aria-label="Manifest"
        >
          <p class="head">
            Manifest · {entries.length} aboard
            <!-- Until the first lock of the visit: say these rows open things. -->
            {#if !visit.locked}<span class="hint">
                {selection.input === 'touch' ? 'Tap' : 'Select'} a row to open it
              </span>{/if}
          </p>
          <ol>
            {#each entries as entry (entry.slug)}
              <li>
                <a
                  href={resolve('/manifest/[slug]', { slug: entry.slug })}
                  data-row={entry.slug}
                  class={{
                    lit: selection.acquired === entry.slug,
                    locked: selection.locked === entry.slug
                  }}
                  aria-current={selection.locked === entry.slug ? 'true' : undefined}
                  onclick={(e) => choose(e, entry.slug)}
                  onkeydown={step}
                  onfocus={() => acquire(entry.slug)}
                  onblur={() => unacquire(entry.slug)}
                >
                  <span class="kind">{entry.kind}</span>
                  <span class="title">{entry.title}</span>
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
</T.Group>

<style>
  .anchor {
    transform: translateY(-50%);
  }
  /* The projected light, from the planet's data colour (tokens.ts). */
  .holo {
    --glow: color-mix(in oklab, var(--data) 18%, transparent);
    position: relative;
    width: 20rem;
    padding: 1rem 1.1rem 0.9rem;
    color: color-mix(in oklab, var(--data) 45%, white);
    font-family: var(--font-mono);
    font-size: 0.78rem;
    letter-spacing: 0.03em;
    background:
      repeating-linear-gradient(
        0deg,
        color-mix(in oklab, var(--data) 6%, transparent) 0 1px,
        transparent 1px 3px
      ),
      linear-gradient(
        180deg,
        color-mix(in oklab, var(--data) 10%, transparent),
        color-mix(in oklab, var(--data) 3%, transparent)
      ),
      color-mix(in oklab, var(--bg) 72%, transparent);
    border: 1px solid color-mix(in oklab, var(--data) 35%, transparent);
    border-radius: 3px;
    box-shadow:
      0 0 1.5rem var(--glow),
      inset 0 0 1.5rem color-mix(in oklab, var(--data) 8%, transparent);
    text-shadow: 0 0 0.5rem color-mix(in oklab, var(--data) 55%, transparent);
    user-select: none;
    /* Whatever passes behind the sheet (pods, the planet's limb) is softened
       and dimmed, so the rows stay readable over it. */
    backdrop-filter: blur(3px) saturate(0.6);
    animation: boot 0.9s var(--ease-out) both;
  }
  /* Powering up: the sheet opens from its middle line and brightens. */
  @keyframes boot {
    from {
      opacity: 0.25;
      clip-path: inset(50% 0);
    }
    to {
      opacity: 1;
      clip-path: inset(0 0);
    }
  }
  .head {
    margin: 0 0 0.6rem;
    text-transform: uppercase;
    color: var(--data);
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
    transition:
      background-color 160ms var(--ease-out),
      color 160ms var(--ease-out);
  }
  a:focus-visible,
  a.lit {
    background: color-mix(in oklab, var(--data) 16%, transparent);
    color: #fff;
  }
  /* Rows read as links: the title underlines as it is acquired. */
  .title {
    text-decoration: underline 1px transparent;
    text-underline-offset: 0.25em;
    transition: text-decoration-color 160ms var(--ease-out);
  }
  a.lit .title,
  a:focus-visible .title {
    text-decoration-color: color-mix(in oklab, var(--data) 70%, transparent);
  }
  /* The locked row keeps a signal tick: this is what the panel is showing. */
  a.locked {
    box-shadow: inset 2px 0 0 var(--signal);
    color: #fff;
  }
  a:focus-visible {
    outline: 1px solid color-mix(in oklab, var(--data) 80%, white);
    outline-offset: 1px;
  }
  .hint {
    display: block;
    margin-top: 0.25rem;
    text-transform: none;
    color: color-mix(in oklab, var(--data) 70%, black);
  }
  .kind,
  .foot {
    color: color-mix(in oklab, var(--data) 85%, black);
    text-transform: uppercase;
  }
  .foot {
    display: inline-block;
    padding: 0.2rem 0.4rem;
  }
  @media (prefers-reduced-motion: reduce) {
    .holo {
      animation: none;
    }
  }
</style>
