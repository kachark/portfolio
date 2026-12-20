<script lang="ts">
  // The maneuver sandbox: the viewer draws a formation (the target
  // distribution), the solver finds the dynamics-aware transport plan, and
  // the fleet flies it: two burns each along Clohessy–Wiltshire arcs.
  import { onMount } from 'svelte';
  import { norm, type Vec3 } from '$lib/scene/objects/swarm/cw';
  import { agentAt, arrivalOf, transferOf, type Plan } from '$lib/scene/objects/swarm/scenario';
  import {
    AGENTS,
    formationFrom,
    H,
    PRESETS,
    sandboxAgents,
    solve,
    toP,
    W,
    type P2,
    type Solved
  } from './formation';

  const SPEED = 1.7; // simulated seconds per second
  const TAG = 1.3; // the comms tag runs this long (sim s) before the first burn
  const BURN = 0.6;
  const ARC_SAMPLES = 48;
  const TAP = 0.08; // a stroke shorter than this is a tap

  let seed = $state(1);
  let formation = $state<P2[]>([]);
  let fromTaps = $state(false);
  let stroke = $state<P2[]>([]);
  let drawing = $state(false);
  let phase = $state<'draw' | 'fly' | 'done'>('draw');
  let solved = $state<Solved | null>(null);
  let showNearest = $state(false);
  let t = $state(0);
  let reduced = false;

  let svg: SVGSVGElement;

  const agents = $derived(sandboxAgents(seed));
  const ready = $derived(formation.length === AGENTS);
  const flying = $derived(solved?.optimal);
  const end = $derived(flying ? arrivalOf(flying) + 0.6 : 0);

  onMount(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    reduced = mq.matches;
    const on = (e: MediaQueryListEvent) => (reduced = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  // --- Drawing --------------------------------------------------------------
  // Map the pointer through the SVG's on-screen box rather than
  // getScreenCTM(), which ignores CSS 3D transforms (the sandbox may be shown
  // on the cabin's arm panel, placed in 3D). The viewBox is fitted with
  // preserveAspectRatio "xMidYMid meet".
  function toWorld(e: PointerEvent): P2 {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return [0, 0];
    const scale = Math.min(r.width / (2 * W), r.height / (2 * H));
    const x = (e.clientX - (r.left + r.width / 2)) / scale;
    const y = (e.clientY - (r.top + r.height / 2)) / scale;
    const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
    return [clamp(x, W - 0.1), clamp(-y, H - 0.1)];
  }

  function down(e: PointerEvent) {
    if (e.button !== 0 || phase === 'fly') return;
    if (phase === 'done') clearPlan();
    svg.setPointerCapture(e.pointerId);
    drawing = true;
    stroke = [toWorld(e)];
  }
  function move(e: PointerEvent) {
    if (!drawing) return;
    const p = toWorld(e);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.02) stroke.push(p);
  }
  function up() {
    if (!drawing) return;
    drawing = false;
    let length = 0;
    for (let k = 1; k < stroke.length; k++)
      length += Math.hypot(stroke[k][0] - stroke[k - 1][0], stroke[k][1] - stroke[k - 1][1]);
    if (length < TAP) {
      // Tap: place one point; a new set of taps replaces a drawn stroke.
      const base = fromTaps ? formation : [];
      if (base.length < AGENTS) formation = [...base, stroke[0]];
      fromTaps = true;
      stroke = [];
    } else {
      formation = formationFrom(stroke);
      fromTaps = false;
    }
  }

  function preset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    clearPlan();
    stroke = p.stroke();
    formation = formationFrom(stroke);
    fromTaps = false;
  }

  function clearPlan() {
    phase = 'draw';
    solved = null;
    showNearest = false;
    t = 0;
  }
  function reset() {
    clearPlan();
    formation = [];
    stroke = [];
  }
  function newScenario() {
    seed += 1;
    clearPlan();
  }

  // --- Flying ---------------------------------------------------------------
  function maneuver() {
    if (!ready) return;
    solved = solve(seed, formation);
    play();
  }
  function play() {
    if (!solved) return;
    if (reduced) {
      t = end;
      phase = 'done';
      return;
    }
    t = -TAG;
    phase = 'fly';
  }

  $effect(() => {
    if (phase !== 'fly') return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      t += (Math.min(0.1, (now - last) / 1000) || 0) * SPEED;
      last = now;
      if (t >= end) {
        t = end;
        phase = 'done';
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  // --- What to draw ---------------------------------------------------------
  const svgPt = ([u, w]: P2) => `${u.toFixed(3)},${(-w).toFixed(3)}`;

  function arcs(p: Plan): string[] {
    if (!solved) return [];
    const targets = solved.targets;
    return p.agents.map((a, i) => {
      const pts: string[] = [];
      for (let k = 0; k <= ARC_SAMPLES; k++)
        pts.push(svgPt(toP(agentAt(p, targets, i, (k / ARC_SAMPLES) * a.transfer))));
      return `M${pts.join('L')}`;
    });
  }
  const optimalArcs = $derived(solved ? arcs(solved.optimal) : []);
  const nearestArcs = $derived(solved && showNearest ? arcs(solved.nearest) : []);

  const positions = $derived(
    agents.map((a, i): P2 =>
      flying && solved && t > 0 ? toP(agentAt(flying, solved.targets, i, t)) : toP(a.start.r)
    )
  );

  // Engine flares: opposite each impulse, sharp on, quick off.
  const burns = $derived.by(() => {
    if (!flying || phase !== 'fly') return [];
    const dvMax = Math.max(
      ...flying.agents.map((_, i) => {
        const x = transferOf(flying, i);
        return Math.max(norm(x.dv1), norm(x.dv2));
      })
    );
    return flying.agents.flatMap((a, i) => {
      const x = transferOf(flying, i);
      const atArrival = t > a.transfer * 0.5;
      const b = t - (atArrival ? a.transfer : 0);
      if (b < 0 || b > BURN) return [];
      const dv: Vec3 = atArrival ? x.dv2 : x.dv1;
      const mag = norm(dv) || 1;
      const [du, dw] = toP(dv);
      const len = (0.16 + 0.26 * Math.min(1, mag / dvMax)) * (0.8 + 0.2 * a.size);
      const strength = Math.min(1, b / 0.06) * (1 - Math.max(0, (b - BURN * 0.4) / (BURN * 0.6)));
      const [u, w] = positions[i];
      return [{ i, u, w, tu: u - (du / mag) * len, tw: w - (dw / mag) * len, strength }];
    });
  });

  const tagOn = $derived(phase === 'fly' && t < 0.7);
  const pct = $derived(
    solved ? Math.round((solved.cost.nearest / solved.cost.optimal - 1) * 100) : 0
  );
  const fmt = (x: number) => x.toFixed(2);
  const status = $derived(
    phase === 'done' && solved
      ? `Maneuver complete. Delta-v ${fmt(solved.cost.optimal)}; nearest-distance would cost ${fmt(solved.cost.nearest)}.`
      : ready
        ? 'Formation ready.'
        : ''
  );
</script>

<figure class="sandbox">
  <div class="toolbar">
    <span class="label">Presets</span>
    {#each PRESETS as p (p.id)}
      <button type="button" onclick={() => preset(p.id)} disabled={phase === 'fly'}>
        {p.label}
      </button>
    {/each}
    <button type="button" class="quiet" onclick={reset} disabled={phase === 'fly'}>Reset</button>
  </div>

  <div class="plot">
    <svg
      bind:this={svg}
      viewBox="{-W} {-H} {2 * W} {2 * H}"
      class={{ drawable: phase !== 'fly' }}
      role="img"
      aria-label="Top-down view of the relative orbit plane: {AGENTS} amber craft on the left, and the formation you draw on the right."
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
    >
      <!-- Frame: the reference orbit at the centre, along-track to the right. -->
      <g class="frame">
        <line x1={-W} y1="0" x2={W} y2="0" />
        <line x1="0" y1={-H} x2="0" y2={H} />
        <path d="M-0.06,0 L0.06,0 M0,-0.06 L0,0.06" class="chief" />
        <text x={W - 0.1} y="0.16" text-anchor="end">along-track →</text>
        <text x="0.08" y={-H + 0.2}>radial ↑</text>
      </g>

      {#if stroke.length > 1}
        <polyline class="stroke" points={stroke.map(svgPt).join(' ')} />
      {/if}

      {#each nearestArcs as d, i (i)}
        <path class="arc nearest" {d} />
      {/each}
      {#if flying && phase !== 'draw'}
        {#each optimalArcs as d, i (i)}
          <path
            class="arc"
            {d}
            pathLength="1"
            stroke-dasharray="1 1"
            stroke-dashoffset={1 - Math.max(0, Math.min(1, t / flying.agents[i].transfer))}
          />
        {/each}
      {/if}

      {#each formation as p, j (j)}
        <circle class="slot" cx={p[0]} cy={-p[1]} r="0.07" />
      {/each}

      {#each burns as b (b.i)}
        <line class="plume" x1={b.u} y1={-b.w} x2={b.tu} y2={-b.tw} style:opacity={b.strength} />
        <circle class="nozzle" cx={b.u} cy={-b.w} r="0.06" style:opacity={b.strength} />
      {/each}

      {#each agents as a, i (i)}
        <circle class="agent" cx={positions[i][0]} cy={-positions[i][1]} r={0.045 * a.size} />
      {/each}

      {#if formation.length === 0 && phase === 'draw'}
        <text class="hint" x="0.9" y="0.04" text-anchor="middle">Draw a formation here</text>
      {/if}
    </svg>

    {#if tagOn}
      <p class="label comms" aria-hidden="true"><span class="dot"></span>Performing maneuver</p>
    {/if}
  </div>

  <div class="controls">
    {#if phase === 'done' && solved}
      <p class="result">
        <span class="label">Δv</span>
        <strong>{fmt(solved.cost.optimal)}</strong>
        <span class="dim">
          · nearest-distance would cost {fmt(solved.cost.nearest)}{pct > 0 ? ` (+${pct}%)` : ''}
        </span>
      </p>
      <div class="actions">
        <button
          type="button"
          onclick={() => (showNearest = !showNearest)}
          aria-pressed={showNearest}
        >
          {showNearest ? 'Hide' : 'Show'} nearest-distance paths
        </button>
        <button type="button" class="quiet" onclick={play}>Replay</button>
        <button type="button" class="quiet" onclick={newScenario}>New scenario</button>
      </div>
    {:else}
      <p class="count label">
        {#if phase === 'fly'}Maneuvering…{:else}Formation {formation.length} / {AGENTS}{/if}
      </p>
      <div class="actions">
        <button
          type="button"
          class="primary"
          onclick={maneuver}
          disabled={!ready || phase === 'fly'}
        >
          Maneuver
        </button>
        <button type="button" class="quiet" onclick={newScenario} disabled={phase === 'fly'}>
          New scenario
        </button>
      </div>
    {/if}
  </div>

  <p class="visually-hidden" aria-live="polite">{status}</p>
  <figcaption>
    Draw a stroke (or tap {AGENTS} points) to set the formation, then run the maneuver. The solver assigns
    each craft a slot by the fuel it will actually burn: two impulses along a Clohessy–Wiltshire arc.
    <span class="key"><i class="k-agent"></i>nimble</span>
    <span class="key"><i class="k-agent heavy"></i>heavy, 3× the fuel per Δv</span>
    <span class="key"><i class="k-slot"></i>formation slot</span>
    <span class="label scenario">Scenario {String(seed).padStart(2, '0')}</span>
  </figcaption>
</figure>

<style>
  .sandbox {
    margin: var(--space-4) 0;
    padding: var(--space-3);
    display: grid;
    gap: var(--space-3);
    font-family: var(--font-sans);
    font-size: var(--step--1);
    color: var(--ink-dim);
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .toolbar,
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .toolbar .label {
    margin-right: var(--space-1);
  }
  button {
    font: inherit;
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.04em;
    min-height: 2rem;
    padding: 0.3rem 0.7rem;
    color: var(--ink);
    background: transparent;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    cursor: pointer;
    transition:
      border-color 160ms,
      color 160ms;
  }
  button:hover:not(:disabled) {
    border-color: var(--ink-faint);
  }
  button:disabled {
    color: var(--ink-faint);
    cursor: default;
  }
  button.primary:not(:disabled) {
    color: var(--accent);
    border-color: color-mix(in oklab, var(--accent) 45%, var(--line));
  }
  button.quiet {
    color: var(--ink-dim);
  }

  .plot {
    position: relative;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 30 / 19;
    background: var(--bg);
    border-radius: var(--radius);
    user-select: none;
  }
  svg.drawable {
    cursor: crosshair;
    touch-action: none;
  }
  .frame line {
    stroke: var(--line);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .frame .chief {
    stroke: var(--ink-faint);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .frame text,
  .hint {
    font-family: var(--font-mono);
    font-size: 0.11px;
    letter-spacing: 0.04em;
    fill: var(--ink-faint);
  }
  .hint {
    font-size: 0.13px;
    fill: var(--ink-dim);
  }
  .stroke {
    fill: none;
    stroke: var(--accent-cool);
    stroke-opacity: 0.18;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .slot {
    fill: none;
    stroke: var(--accent-cool);
    stroke-width: 1.25;
    vector-effect: non-scaling-stroke;
  }
  /* Arcs scale with the plot: the dash reveal needs pathLength in user units. */
  .arc {
    fill: none;
    stroke: var(--accent);
    stroke-opacity: 0.5;
    stroke-width: 0.011;
    stroke-linecap: round;
  }
  .arc.nearest {
    stroke: var(--ink-dim);
    stroke-opacity: 0.55;
    stroke-width: 0.009;
    stroke-dasharray: 0.035 0.045;
  }
  .agent {
    fill: var(--accent);
    filter: drop-shadow(0 0 0.03px var(--accent));
  }
  .plume {
    stroke: #fff3dc;
    stroke-width: 2;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
    filter: drop-shadow(0 0 0.04px var(--accent));
  }
  .nozzle {
    fill: #fff3dc;
  }

  .comms {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.3rem 0.6rem;
    white-space: nowrap;
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    color: var(--accent);
    background: color-mix(in oklab, var(--bg) 70%, transparent);
    border: 1px solid color-mix(in oklab, var(--accent) 28%, var(--line));
    border-radius: var(--radius);
    animation: incoming 1.2s steps(1, end) both;
  }
  .dot {
    width: 0.4em;
    height: 0.4em;
    border-radius: 50%;
    background: currentColor;
    animation: blink 0.5s steps(1, end) infinite;
  }
  @keyframes incoming {
    0% {
      opacity: 0;
    }
    8% {
      opacity: 0.7;
    }
    14% {
      opacity: 0.1;
    }
    20% {
      opacity: 0.9;
    }
    25% {
      opacity: 0.3;
    }
    30% {
      opacity: 1;
    }
  }
  @keyframes blink {
    50% {
      opacity: 0.2;
    }
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-3);
    min-height: 2rem;
  }
  .controls p {
    margin: 0;
  }
  .result {
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    color: var(--ink);
  }
  .result strong {
    font-weight: 400;
    color: var(--accent);
    margin: 0 0.3em;
  }
  .dim {
    color: var(--ink-dim);
  }

  figcaption {
    line-height: 1.55;
  }
  .key {
    white-space: nowrap;
    margin-right: var(--space-2);
  }
  .key i {
    display: inline-block;
    vertical-align: middle;
    margin-right: 0.35em;
    border-radius: 50%;
  }
  .k-agent {
    width: 0.4rem;
    height: 0.4rem;
    background: var(--accent);
  }
  .k-agent.heavy {
    width: 0.62rem;
    height: 0.62rem;
  }
  .k-slot {
    width: 0.55rem;
    height: 0.55rem;
    border: 1px solid var(--accent-cool);
  }
  .scenario {
    display: inline-block;
    font-size: 0.6875rem;
    color: var(--ink-faint);
  }

  @media (prefers-reduced-motion: reduce) {
    .comms,
    .dot {
      animation: none;
    }
  }
</style>
