<script lang="ts">
  // The working loop. The ordered list is the content (and what assistive
  // tech reads); on wide screens the drawing replaces it visually, on narrow
  // ones the list itself becomes a vertical flow.
  import { process } from '$lib/content/making-of/copy';

  const { steps, back } = process.loop;

  // Drawing geometry (viewBox units, roughly px at full width).
  const W = 760;
  const NODE = { w: 96, h: 50, c: 8 };
  const ROW = 128; // the main row's centre line
  const DB_ROW = 34; // coord.db sits above the agents it serves
  const RETURN = 222; // the return path back to Koray
  const main = steps.filter((s) => s.code !== 'DB');
  const db = steps.find((s) => s.code === 'DB');
  const xOf = (i: number) => 58 + i * ((W - 116) / (main.length - 1));
  const agentsX = xOf(main.findIndex((s) => s.code === 'A'));
  const leadX = xOf(main.findIndex((s) => s.code === 'L'));

  const chamfer = (cx: number, cy: number) => {
    const x0 = cx - NODE.w / 2;
    const y0 = cy - NODE.h / 2;
    const { w, h, c } = NODE;
    return `M${x0 + c} ${y0} H${x0 + w} V${y0 + h - c} L${x0 + w - c} ${y0 + h} H${x0} V${y0 + c} Z`;
  };
  const half = NODE.w / 2;
</script>

<figure class="loop">
  <svg viewBox="0 0 {W} 250" aria-hidden="true" focusable="false">
    <defs>
      <marker
        id="loop-arrow"
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L8 4 L0 8 z" fill="var(--ash)" />
      </marker>
    </defs>

    <!-- Main row: me → lead → briefs → agents → review → merge. -->
    {#each main.slice(0, -1) as s, i (s.code)}
      <line
        class="edge"
        x1={xOf(i) + half}
        y1={ROW}
        x2={xOf(i + 1) - half - 2}
        y2={ROW}
        marker-end="url(#loop-arrow)"
      />
    {/each}

    <!-- Agents and the lead both read and write the shared database. -->
    {#if db}
      <line
        class="edge data"
        x1={agentsX}
        y1={ROW - NODE.h / 2 - 2}
        x2={agentsX}
        y2={DB_ROW + NODE.h / 2 + 2}
        marker-start="url(#loop-arrow)"
        marker-end="url(#loop-arrow)"
      />
      <path
        class="edge data dashed"
        d="M{leadX} {ROW - NODE.h / 2} V{DB_ROW} H{agentsX - half - 2}"
        marker-end="url(#loop-arrow)"
      />
      <path class="node db" d={chamfer(agentsX, DB_ROW)} />
      <text class="code" x={agentsX} y={DB_ROW - 6}>{db.code}</text>
      <text class="name" x={agentsX} y={DB_ROW + 12}>{db.name}</text>
    {/if}

    <!-- The return: results go back to me, and my next note starts a round. -->
    <path
      class="edge return"
      d="M{xOf(main.length - 1)} {ROW + NODE.h / 2} V{RETURN} H{xOf(0)} V{ROW + NODE.h / 2 + 2}"
      marker-end="url(#loop-arrow)"
    />
    <text class="back" x={W / 2} y={RETURN - 8}>{back}</text>

    {#each main as s, i (s.code)}
      <path class={['node', { me: s.code === 'K' }]} d={chamfer(xOf(i), ROW)} />
      <text class="code" x={xOf(i)} y={ROW - 6}>{s.code}</text>
      <text class="name" x={xOf(i)} y={ROW + 12}>{s.name}</text>
    {/each}
  </svg>

  <ol class="flow">
    {#each steps as s (s.code)}
      <li>
        <span class="label">{s.code}</span>
        <strong>{s.name}</strong>
        <span>{s.body}</span>
      </li>
    {/each}
    <li class="return"><span>{back}</span></li>
  </ol>

  <figcaption>{process.loop.caption}</figcaption>
</figure>

<style>
  .loop {
    margin: 0;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .node {
    fill: var(--umber);
    stroke: var(--seam);
    stroke-width: 1;
  }
  .node.me {
    stroke: var(--sodium);
  }
  .node.db {
    stroke: var(--data);
  }
  .edge {
    stroke: var(--ash);
    stroke-width: 1;
    fill: none;
  }
  .edge.data {
    stroke: var(--data);
  }
  .dashed,
  .return {
    stroke-dasharray: 3 4;
  }
  text {
    text-anchor: middle;
  }
  .code {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.1em;
    fill: var(--ash);
  }
  .name {
    font-family: var(--font-sans);
    font-size: 13px;
    fill: var(--parchment);
  }
  .back {
    font-family: var(--font-serif);
    font-style: italic;
    font-size: 13px;
    fill: var(--ash);
  }

  /* The list: hidden visually beside the drawing, but always read. */
  .flow {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  figcaption {
    margin-top: var(--space-4);
    max-width: var(--measure);
    font-family: var(--font-serif);
    color: var(--ash);
  }

  @media (max-width: 44rem) {
    svg {
      display: none;
    }
    .flow {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip-path: none;
      white-space: normal;
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
    }
    .flow li {
      position: relative;
      display: grid;
      grid-template-columns: 2.5rem 1fr;
      gap: 0 var(--space-3);
      padding: 0 0 var(--space-4);
    }
    /* A hairline spine joins each step to the next. */
    .flow li::before {
      content: '';
      position: absolute;
      left: 1.25rem;
      top: 1.6rem;
      bottom: 0.2rem;
      border-left: 1px solid var(--seam);
    }
    .flow .label {
      grid-row: span 2;
      justify-self: center;
      color: var(--data);
    }
    .flow strong {
      font-weight: 500;
      color: var(--parchment);
    }
    .flow span:last-child {
      color: var(--ash);
      font-size: var(--step--1);
    }
    .flow .return {
      grid-template-columns: 1fr;
      padding: var(--space-2) 0 0 var(--space-6);
      font-family: var(--font-serif);
      font-style: italic;
    }
    .flow .return::before {
      border: 1px dashed var(--seam);
      border-right: 0;
      top: -0.5rem;
      left: 1.25rem;
      width: 1.5rem;
      height: 1.4rem;
    }
  }
</style>
