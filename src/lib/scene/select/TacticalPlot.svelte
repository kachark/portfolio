<script lang="ts">
  // The swarm's tactical plot, at the head of its reading panel: the relative
  // orbit plane, live, with the real fleet on it. Draw a formation (or pick
  // one) and the swarm outside flies it; the plot shows the assignment and the
  // arcs. The window is the effect, the plot is the instrument.
  import { formationFrom, PRESETS, type P2 } from '$lib/components/maneuver/formation';
  import { COUNT } from '$lib/scene/objects/swarm/scenario';
  import { commandSwarm, selection } from './selection.svelte';

  let { color }: { color: string } = $props();

  // Plot extents in the swarm's frame: along-track ±U (right), radial ±V (up).
  const U = 2.5;
  const V = 1.6;
  // Sandbox presets are drawn right of their fleet at x = 0.9 and about twice
  // the swarm's scale: centre and shrink them onto the formation.
  const fromSandbox = ([u, w]: P2): P2 => [(u - 0.9) * 0.5, w * 0.5];

  let svg: SVGSVGElement;
  let stroke = $state<P2[]>([]);
  let drawing = $state(false);
  let slots = $state<P2[]>([]);

  const report = $derived(selection.swarm);
  const commanded = $derived(selection.command !== null);
  const pt = ([u, w]: P2) => `${u.toFixed(3)},${(-w).toFixed(3)}`;

  // Map through the on-screen box (robust to any CSS transform).
  function toPlot(e: PointerEvent): P2 {
    const r = svg.getBoundingClientRect();
    const s = Math.min(r.width / (2 * U), r.height / (2 * V));
    const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
    return [
      clamp((e.clientX - (r.left + r.width / 2)) / s, U - 0.05),
      clamp(-(e.clientY - (r.top + r.height / 2)) / s, V - 0.05)
    ];
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    drawing = true;
    stroke = [toPlot(e)];
  }
  function move(e: PointerEvent) {
    if (!drawing) return;
    const p = toPlot(e);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.03) stroke.push(p);
  }
  function up() {
    if (!drawing) return;
    drawing = false;
    if (stroke.length > 2) execute(stroke);
  }
  function preset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (p) execute(p.stroke().map(fromSandbox));
  }
  function execute(line: P2[]) {
    stroke = line;
    slots = formationFrom(line, COUNT);
    commandSwarm(slots);
  }

  const shown = $derived(commanded ? slots : report.slots);
  // Assignment: each craft to its slot.
  const links = $derived.by(() => {
    const match = report.match;
    if (!match) return [];
    return report.agents.flatMap((a, i) => (shown[match[i]] ? [[a, shown[match[i]]]] : []));
  });
  const status = $derived(
    !commanded
      ? 'Draw a formation'
      : report.phase === 'maneuver'
        ? 'Performing maneuver'
        : report.phase === 'holding'
          ? 'Holding formation'
          : 'Plan sent'
  );
  const pct = $derived(
    report.cost ? Math.round((report.cost.nearest / report.cost.optimal - 1) * 100) : 0
  );
</script>

<div class="plot" style:--data={color}>
  <p class="head">
    <span>Tactical plot</span><span class="state">{status}</span>
  </p>
  <svg
    bind:this={svg}
    viewBox="{-U} {-V} {2 * U} {2 * V}"
    role="img"
    aria-label="Tactical plot of the swarm: {COUNT} craft. Draw a formation, or choose a preset, and the swarm outside flies it."
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
  >
    <g class="grid">
      {#each [-2, -1, 1, 2] as u (u)}<line x1={u} y1={-V} x2={u} y2={V} />{/each}
      {#each [-1, 1] as w (w)}<line x1={-U} y1={w} x2={U} y2={w} />{/each}
      <line class="axis" x1={-U} y1="0" x2={U} y2="0" />
      <line class="axis" x1="0" y1={-V} x2="0" y2={V} />
    </g>
    {#if stroke.length > 1}<polyline class="stroke" points={stroke.map(pt).join(' ')} />{/if}
    {#each report.arcs ?? [] as arc, i (i)}
      <polyline class="arc" points={arc.map(pt).join(' ')} />
    {/each}
    {#each links as [a, s], i (i)}
      <line class="link" x1={a[0]} y1={-a[1]} x2={s[0]} y2={-s[1]} />
    {/each}
    {#each shown as s, j (j)}<circle class="slot" cx={s[0]} cy={-s[1]} r="0.07" />{/each}
    {#each report.agents as a, i (i)}
      <circle class="agent" cx={a[0]} cy={-a[1]} r={0.045 * (report.sizes[i] ?? 1) + 0.02} />
    {/each}
  </svg>
  <div class="row">
    {#each PRESETS as p (p.id)}
      <button type="button" onclick={() => preset(p.id)}>{p.label}</button>
    {/each}
    {#if report.cost && commanded}
      <span class="dv">
        Δv {report.cost.optimal.toFixed(2)}{pct > 0 ? ` · nearest +${pct}%` : ''}
      </span>
    {/if}
  </div>
  <p class="visually-hidden" aria-live="polite">{status}</p>
</div>

<style>
  .plot {
    padding: 0.65rem 0.7rem 0.6rem;
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--data);
    background:
      repeating-linear-gradient(
        0deg,
        color-mix(in oklab, var(--data) 7%, transparent) 0 1px,
        transparent 1px 3px
      ),
      color-mix(in oklab, var(--data) 5%, transparent);
    border: 1px solid color-mix(in oklab, var(--data) 35%, transparent);
    border-radius: 3px;
    box-shadow: 0 0 1.5rem color-mix(in oklab, var(--data) 14%, transparent);
    text-shadow: 0 0 0.4rem color-mix(in oklab, var(--data) 50%, transparent);
  }
  .head {
    display: flex;
    justify-content: space-between;
    margin: 0 0 0.35rem;
  }
  .state {
    opacity: 0.8;
  }
  svg {
    display: block;
    width: 100%;
    aspect-ratio: 2.5 / 1.6;
    touch-action: none;
    cursor: crosshair;
  }
  .grid line {
    stroke: color-mix(in oklab, var(--data) 14%, transparent);
    stroke-width: 0.01;
  }
  .grid .axis {
    stroke: color-mix(in oklab, var(--data) 30%, transparent);
  }
  .stroke {
    fill: none;
    stroke: color-mix(in oklab, var(--data) 40%, transparent);
    stroke-width: 0.025;
    stroke-dasharray: 0.06 0.05;
  }
  .arc {
    fill: none;
    stroke: color-mix(in oklab, var(--accent) 55%, transparent);
    stroke-width: 0.018;
  }
  .link {
    stroke: color-mix(in oklab, var(--data) 45%, transparent);
    stroke-width: 0.012;
  }
  .slot {
    fill: none;
    stroke: var(--data);
    stroke-width: 0.022;
  }
  .agent {
    fill: var(--accent);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.35rem;
  }
  button {
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    color: inherit;
    padding: 0.3rem 0.55rem;
    background: transparent;
    border: 1px solid color-mix(in oklab, var(--data) 35%, transparent);
    border-radius: 2px;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: color-mix(in oklab, var(--data) 16%, transparent);
  }
  .dv {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }
</style>
