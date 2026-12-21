<script lang="ts">
  // One layer of the scene drawn as a flat plate (16:10, like the cabin's
  // design aspect). Stacked in Exploded.svelte, the five plates add up to the
  // porthole view; pulled apart, each shows only what its layer contributes.
  // Colours come from the page's custom properties (see making-of/+page).
  import { rng } from '$lib/scene/planet/params';
  import type { LayerId } from '$lib/content/making-of/copy';

  let { layer }: { layer: Exclude<LayerId, 'all'> } = $props();
  const uid = $props.id();

  /** A fixed sky, so the drawing is the same on every visit and in prerender. */
  const STAR_SEED = 419;
  const FIELD_STARS = 70;
  const BAND_STARS = 90;
  const roll = rng(STAR_SEED);
  const stars = [
    ...Array.from({ length: FIELD_STARS }, () => ({
      x: roll() * 160,
      y: roll() * 100,
      r: 0.15 + roll() ** 4 * 0.55
    })),
    // The faint band: a diagonal great circle, seen edge-on.
    ...Array.from({ length: BAND_STARS }, () => {
      const t = roll() * 180 - 10;
      const spread = (roll() + roll() + roll() - 1.5) * 9;
      return { x: t, y: 78 - t * 0.46 + spread, r: 0.12 + roll() * 0.2 };
    })
  ];

  // The window opening in the cabin plate, chamfered like everything else.
  const WIN = { x0: 9, y0: 7, x1: 151, y1: 70, c: 7 };
  const windowPath = `M${WIN.x0 + WIN.c} ${WIN.y0} H${WIN.x1 - WIN.c} L${WIN.x1} ${WIN.y0 + WIN.c}
    V${WIN.y1 - WIN.c} L${WIN.x1 - WIN.c} ${WIN.y1} H${WIN.x0 + WIN.c} L${WIN.x0} ${WIN.y1 - WIN.c}
    V${WIN.y0 + WIN.c} Z`;

  // The swarm's orbit: an ellipse around the planet, tilted like the real one.
  const PLANET = { cx: 44, cy: 142, r: 92 };
  const SWARM = [0.18, 0.24, 0.3, 0.36, 0.42, 0.48];
  const ORBIT = { rx: 118, ry: 30, tilt: -11 };
  const onOrbit = (t: number) => {
    const a = -Math.PI * t * 2;
    const k = (ORBIT.tilt * Math.PI) / 180;
    const x = Math.cos(a) * ORBIT.rx;
    const y = Math.sin(a) * ORBIT.ry;
    return {
      x: PLANET.cx + x * Math.cos(k) - y * Math.sin(k),
      y: PLANET.cy - 66 + x * Math.sin(k) + y * Math.cos(k)
    };
  };
  const craft = SWARM.map(onOrbit);
</script>

<svg viewBox="0 0 160 100" aria-hidden="true" focusable="false">
  {#if layer === 'stars'}
    <rect width="160" height="100" fill="var(--void)" />
    {#each stars as s, i (i)}
      <circle cx={s.x} cy={s.y} r={s.r} fill="var(--parchment)" opacity={0.35 + s.r} />
    {/each}
  {:else if layer === 'planet'}
    <defs>
      <radialGradient id="{uid}-dayside" cx="0.78" cy="0.08" r="0.9">
        <stop offset="0" stop-color="var(--atmosphere)" stop-opacity="0.95" />
        <stop offset="0.38" stop-color="var(--atmosphere)" stop-opacity="0.32" />
        <stop offset="0.7" stop-color="var(--void)" stop-opacity="0.9" />
      </radialGradient>
    </defs>
    <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} fill="url(#{uid}-dayside)" />
    <circle
      cx={PLANET.cx}
      cy={PLANET.cy}
      r={PLANET.r + 1}
      fill="none"
      stroke="var(--atmosphere)"
      stroke-width="0.8"
      stroke-dasharray="0 150 120 400"
      opacity="0.8"
    />
  {:else if layer === 'outside'}
    <ellipse
      cx={PLANET.cx}
      cy={PLANET.cy - 66}
      rx={ORBIT.rx}
      ry={ORBIT.ry}
      transform="rotate({ORBIT.tilt} {PLANET.cx} {PLANET.cy - 66})"
      fill="none"
      stroke="var(--data)"
      stroke-width="0.35"
      stroke-dasharray="1.2 1.6"
      opacity="0.7"
    />
    {#each craft as p, i (i)}
      <circle
        cx={p.x}
        cy={p.y}
        r="1.1"
        fill="var(--hull)"
        stroke="var(--sodium)"
        stroke-width="0.3"
      />
    {/each}
    <!-- Satellite: bus and two panels, sun-rimmed. -->
    <g
      transform="translate(116 27) rotate(-14)"
      fill="var(--hull)"
      stroke="var(--rim)"
      stroke-width="0.35"
    >
      <rect x="-3" y="-2.2" width="6" height="4.4" />
      <rect x="-15" y="-1.6" width="10" height="3.2" />
      <rect x="5" y="-1.6" width="10" height="3.2" />
    </g>
    <!-- The defence craft and its flight path past the limb. -->
    <path
      d="M10 40 C 40 30, 62 22, 84 18"
      fill="none"
      stroke="var(--parchment)"
      stroke-width="0.3"
      stroke-dasharray="0.8 1.4"
      opacity="0.5"
    />
    <path
      d="M84 18 l-6 -2.2 l1.6 2.2 l-1.6 2.2 z"
      fill="var(--hull)"
      stroke="var(--rim)"
      stroke-width="0.35"
    />
    <!-- The poodle, small and far, adrift. -->
    <circle cx="136" cy="52" r="1.6" fill="var(--hull)" stroke="var(--rim)" stroke-width="0.3" />
  {:else if layer === 'cabin'}
    <path
      d="M0 0 H160 V100 H0 Z {windowPath}"
      fill="var(--umber)"
      fill-rule="evenodd"
      stroke="var(--seam)"
      stroke-width="0.4"
    />
    <path d={windowPath} fill="none" stroke="var(--brass)" stroke-width="0.5" opacity="0.6" />
    <!-- Desk edge, polaroids on the glass, the figurine, bobblehead and mug. -->
    <rect x="0" y="78" width="160" height="22" fill="var(--walnut)" />
    <line x1="0" y1="78" x2="160" y2="78" stroke="var(--brass)" stroke-width="0.4" opacity="0.7" />
    {#each [12, 20, 136, 144] as x, i (x)}
      <rect
        {x}
        y={9 + (i % 2) * 3}
        width="6"
        height="7"
        fill="var(--parchment)"
        opacity="0.85"
        transform="rotate({i % 2 ? 6 : -5} {x + 3} 12)"
      />
    {/each}
    <rect x="128" y="66" width="3" height="12" fill="var(--cognac)" />
    <circle cx="142" cy="73" r="2.4" fill="var(--signal)" opacity="0.85" />
    <rect x="140" y="75" width="4" height="3" fill="var(--seam)" />
    <rect x="114" y="73" width="4" height="5" fill="var(--seam)" />
    <circle cx="70" cy="89" r="1.2" fill="var(--sodium)" />
  {:else if layer === 'holo'}
    <!-- The lock box on the satellite, and the manifest on the desk. -->
    <g fill="none" stroke="var(--signal)" stroke-width="0.6">
      <path d="M99 18 v-3 h3 M133 18 v-3 h-3 M99 36 v3 h3 M133 36 v3 h-3" />
    </g>
    <text x="99" y="12" class="tag">LOCK · SAT-01</text>
    <g stroke="var(--data)" fill="none">
      <path d="M22 80 L28 56 H70 L76 80" stroke-width="0.3" opacity="0.5" />
      <rect x="30" y="58" width="38" height="16" stroke-width="0.4" />
      {#each [62, 65, 68, 71] as y, i (y)}
        <line x1="33" y1={y} x2={33 + 26 - i * 5} y2={y} stroke-width="0.6" opacity="0.8" />
      {/each}
    </g>
    <circle cx="96" cy="62" r="7" fill="none" stroke="var(--data)" stroke-width="0.35" />
    <circle
      cx="96"
      cy="62"
      r="3.5"
      fill="none"
      stroke="var(--data)"
      stroke-width="0.25"
      opacity="0.6"
    />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .tag {
    font-family: var(--font-mono);
    font-size: 3px;
    letter-spacing: 0.08em;
    fill: var(--signal);
  }
</style>
