<script lang="ts">
  // Behind the porthole: the scene taken apart, then the process. All copy
  // lives in $lib/content/making-of; this file only composes it.
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import {
    closing,
    design,
    failures,
    meta,
    opening,
    process,
    rounds,
    sandbox,
    scene,
    team
  } from '$lib/content/making-of/copy';
  import ManeuverSandbox from '$lib/components/maneuver/ManeuverSandbox.svelte';
  import Chamfer from '$lib/making-of/Chamfer.svelte';
  import Exploded from '$lib/making-of/Exploded.svelte';
  import LoopDiagram from '$lib/making-of/LoopDiagram.svelte';
  import PlanetRoll from '$lib/making-of/PlanetRoll.svelte';
  import Swatches from '$lib/making-of/Swatches.svelte';
  import TeamGrid from '$lib/making-of/TeamGrid.svelte';
  import { planetFromSeed, randomSeed } from '$lib/scene/planet/params';
  import { cabin, dataColor } from '$lib/theme/tokens';

  /** Prerendered with a fixed planet; each visit then rolls its own, as the ship does. */
  const PRERENDER_SEED = 1;
  let seed = $state(PRERENDER_SEED);
  const planet = $derived(planetFromSeed(seed));
  onMount(() => (seed = randomSeed()));

  const pad = (n: number) => String(n).padStart(2, '0');
</script>

<svelte:head>
  <title>{meta.title}</title>
  <meta name="description" content={meta.description} />
</svelte:head>

<div
  class="making-of"
  style:--soot={cabin.soot}
  style:--umber={cabin.umber}
  style:--seam={cabin.seam}
  style:--walnut={cabin.walnut}
  style:--cognac={cabin.cognac}
  style:--brass={cabin.brass}
  style:--parchment={cabin.parchment}
  style:--ash={cabin.ash}
  style:--sodium={cabin.sodium}
  style:--signal={cabin.signal}
  style:--alert={cabin.alert}
  style:--hull={cabin.soot}
  style:--rim={cabin.parchment}
  style:--data={dataColor[planet.kind]}
  style:--atmosphere={planet.atmosphere}
>
  <a class="skip label" href="#scene">Skip to the scene breakdown</a>
  <header class="bar label">
    <a href={resolve('/')}>← {closing.links.ship}</a>
    <span aria-hidden="true">DOC · MO-01 · {planet.designation}</span>
    <a href={resolve('/manifest')}>{closing.links.manifest}</a>
  </header>

  <main>
    <section class="opening" aria-labelledby="opening-title">
      <div class="lede">
        <p class="label">{opening.label}</p>
        <h1 id="opening-title">{opening.title}</h1>
        {#each opening.paragraphs as p, i (i)}<p class="prose">{p}</p>{/each}
      </div>
      <PlanetRoll {planet} onroll={() => (seed = randomSeed())} />
    </section>

    <section id="scene" aria-labelledby="scene-title">
      <header class="head">
        <p class="label"><span>01</span>{scene.label}</p>
        <h2 id="scene-title">{scene.title}</h2>
        <p class="prose">{scene.intro}</p>
      </header>
      <Exploded layers={scene.layers} />
      <p class="stack label">{scene.stack}</p>
    </section>

    <section aria-labelledby="sandbox-title">
      <header class="head">
        <p class="label"><span>02</span>{sandbox.label}</p>
        <h2 id="sandbox-title">{sandbox.title}</h2>
        <p class="prose">{sandbox.body}</p>
      </header>
      <div class="sandbox"><ManeuverSandbox /></div>
    </section>

    <section aria-labelledby="design-title">
      <header class="head">
        <p class="label"><span>03</span>{design.label}</p>
        <h2 id="design-title">{design.title}</h2>
        {#each design.intro as p, i (i)}<p class="prose">{p}</p>{/each}
      </header>
      <div class="design">
        <Chamfer tag="article">
          <h3 class="struck">{design.rejected.title}</h3>
          <ul class="rejected" aria-label="Dayside palette accents">
            {#each design.rejectedSwatches as s (s.hex)}
              <li><span style:background={s.hex}></span>{s.name} <code>{s.hex}</code></li>
            {/each}
          </ul>
          {#each design.rejected.body as p, i (i)}<p>{p}</p>{/each}
        </Chamfer>
        <div>
          <h3>{design.chosen.title}</h3>
          <p class="prose">{design.chosen.body}</p>
          <Swatches kind={planet.kind} />
        </div>
      </div>
    </section>

    <section aria-labelledby="team-title">
      <header class="head">
        <p class="label"><span>04</span>{team.label}</p>
        <h2 id="team-title">{team.title}</h2>
        <p class="prose">{team.intro}</p>
      </header>
      <TeamGrid />
    </section>

    <section aria-labelledby="process-title">
      <header class="head">
        <p class="label"><span>05</span>{process.label}</p>
        <h2 id="process-title">{process.title}</h2>
        <p class="prose">{process.intro}</p>
      </header>
      <ol class="principles">
        {#each process.principles as p, i (p.name)}
          <li>
            <span class="label">P{pad(i + 1)}</span>
            <h3>{p.name}</h3>
            <p>{p.body}</p>
          </li>
        {/each}
      </ol>
      <div class="rex">
        <h3>{process.rex.title}</h3>
        <p class="prose">{process.rex.body}</p>
      </div>
      <h3 class="loop-title">{process.loop.title}</h3>
      <LoopDiagram />
    </section>

    <section aria-labelledby="rounds-title">
      <header class="head">
        <p class="label"><span>06</span>{rounds.label}</p>
        <h2 id="rounds-title">{rounds.title}</h2>
        <p class="prose">{rounds.intro}</p>
      </header>
      <ol class="rounds">
        {#each rounds.items as r, i (r.said)}
          <li>
            <span class="label">R{pad(i + 1)}</span>
            {#if r.verbatim}
              <blockquote><p>“{r.said}”</p></blockquote>
            {:else}
              <p class="paraphrase">{r.said}</p>
            {/if}
            <p class="changed">{r.changed}</p>
          </li>
        {/each}
      </ol>
      <p class="prose standing">{rounds.standing}</p>
    </section>

    <section aria-labelledby="failures-title">
      <header class="head">
        <!-- The page's one red light (DL rule: red is reserved for one light). -->
        <p class="label">
          <span class="lamp" aria-hidden="true"></span><span>07</span>{failures.label}
        </p>
        <h2 id="failures-title">{failures.title}</h2>
        <p class="prose">{failures.intro}</p>
      </header>
      <ol class="failures">
        {#each failures.items as f, i (i)}
          <li>
            <span class="label">F{pad(i + 1)}</span>
            <p class="what">{f.what}</p>
            <p class="then"><span class="label">Since then</span>{f.then}</p>
          </li>
        {/each}
      </ol>
    </section>

    <section class="closing" aria-labelledby="closing-title">
      <h2 id="closing-title">{closing.title}</h2>
      <p class="prose">{closing.body}</p>
    </section>
  </main>

  <footer class="bar label">
    <a href={resolve('/')}>← {closing.links.ship}</a>
    <a href={resolve('/manifest')}>{closing.links.manifest}</a>
  </footer>
</div>

<style>
  .making-of {
    --void: var(--bg);
    --gutter: clamp(var(--space-4), 5vw, var(--space-6));
    background: var(--soot);
    color: var(--parchment);
    min-height: 100dvh;
  }
  .making-of :global(a) {
    text-decoration-color: color-mix(in oklab, var(--data) 50%, transparent);
  }
  .making-of :global(a:hover) {
    color: var(--data);
  }
  .making-of :global(:focus-visible) {
    outline-color: var(--sodium);
  }
  .making-of .label {
    color: var(--ash);
  }

  .skip {
    position: absolute;
    left: var(--space-3);
    top: -3rem;
    z-index: 2;
    padding: var(--space-2) var(--space-3);
    background: var(--umber);
  }
  .skip:focus {
    top: var(--space-3);
  }

  .bar {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4) var(--gutter);
    border-bottom: 1px solid var(--seam);
  }
  footer.bar {
    border-top: 1px solid var(--seam);
    border-bottom: 0;
  }
  .bar a {
    text-decoration: none;
  }

  main {
    max-width: 80rem;
    margin: 0 auto;
    padding: 0 var(--gutter);
  }
  section {
    padding: var(--space-6) 0;
    border-bottom: 1px solid var(--seam);
  }
  section:last-child {
    border-bottom: 0;
  }

  .opening {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: var(--space-6);
    align-items: center;
    min-height: calc(100svh - 4rem);
  }
  h1 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: clamp(2.25rem, 5vw, 4rem);
    line-height: 1.05;
    letter-spacing: -0.02em;
    margin: var(--space-3) 0 var(--space-5);
    text-wrap: balance;
  }
  .lede .prose + .prose {
    color: var(--ash);
  }

  .head {
    margin-bottom: var(--space-6);
  }
  .head .label span:not(.lamp) {
    color: var(--data);
    margin-right: var(--space-3);
  }
  h2 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: clamp(var(--step-2), 3.4vw, var(--step-3));
    line-height: 1.1;
    letter-spacing: -0.015em;
    margin: var(--space-2) 0 var(--space-4);
    text-wrap: balance;
  }
  h3 {
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: var(--step-1);
    margin: 0 0 var(--space-3);
  }
  .stack {
    margin: var(--space-5) 0 0;
    max-width: 44rem;
    text-transform: none;
    letter-spacing: 0;
  }

  .sandbox {
    max-width: 52rem;
  }

  .design {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    gap: var(--space-5);
    align-items: start;
  }
  .design :global(article p) {
    font-family: var(--font-serif);
    color: var(--ash);
    margin: 0 0 1em;
  }
  .struck {
    text-decoration: line-through;
    text-decoration-color: var(--signal);
    text-decoration-thickness: 1px;
  }
  .rejected {
    list-style: none;
    display: flex;
    gap: var(--space-4);
    padding: 0;
    margin: 0 0 var(--space-4);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    text-transform: uppercase;
  }
  .rejected span {
    display: inline-block;
    width: 0.8rem;
    height: 0.8rem;
    margin-right: var(--space-2);
    vertical-align: -0.1rem;
  }
  .rejected code {
    color: var(--ash);
  }

  .principles {
    list-style: none;
    margin: 0 0 var(--space-6);
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    border-top: 1px solid var(--seam);
    border-left: 1px solid var(--seam);
  }
  .principles li {
    padding: var(--space-4);
    border-right: 1px solid var(--seam);
    border-bottom: 1px solid var(--seam);
  }
  .principles h3 {
    margin: var(--space-2) 0;
  }
  .principles p {
    margin: 0;
    color: var(--ash);
  }
  .rex {
    max-width: var(--measure);
    margin-bottom: var(--space-6);
    padding-left: var(--space-4);
    border-left: 1px solid var(--sodium);
  }
  .loop-title {
    margin-bottom: var(--space-5);
  }

  .rounds,
  .failures {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .rounds li,
  .failures li {
    display: grid;
    grid-template-columns: 3.5rem minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-2) var(--space-5);
    padding: var(--space-4) 0;
    border-top: 1px solid var(--seam);
    align-items: baseline;
  }
  blockquote {
    margin: 0;
  }
  blockquote p,
  .paraphrase {
    margin: 0;
    font-family: var(--font-serif);
    font-size: var(--step-1);
    line-height: 1.35;
  }
  blockquote p {
    font-style: italic;
  }
  .paraphrase {
    color: var(--ash);
  }
  .changed,
  .then {
    margin: 0;
    color: var(--ash);
  }
  .changed::before {
    content: '→ ';
    color: var(--data);
  }
  .standing {
    margin-top: var(--space-5);
    font-style: italic;
  }

  .lamp {
    display: inline-block;
    width: 0.45rem;
    height: 0.45rem;
    margin-right: var(--space-3);
    border-radius: 50%;
    background: var(--alert);
    box-shadow: 0 0 0.6rem var(--alert);
  }
  .what {
    margin: 0;
    font-family: var(--font-serif);
    color: var(--parchment);
  }
  .then .label {
    display: block;
    color: var(--data);
  }

  .closing {
    max-width: var(--measure);
    padding-bottom: var(--space-6);
  }
  .closing .prose {
    font-size: var(--step-1);
  }

  @media (max-width: 52rem) {
    .opening,
    .design {
      grid-template-columns: 1fr;
    }
    .opening {
      min-height: 0;
      gap: var(--space-5);
    }
    .rounds li,
    .failures li {
      grid-template-columns: 1fr;
    }
    .bar span {
      display: none;
    }
  }
</style>
