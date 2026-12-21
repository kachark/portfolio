<script lang="ts">
  // One card per agent from the exported snapshot. The lead gets the wide
  // card: it did the least building and the most holding-together.
  import { snapshot } from '$lib/content/making-of/snapshot';
  import { team } from '$lib/content/making-of/copy';
  import Chamfer from './Chamfer.svelte';

  const [lead, ...crew] = snapshot.agents;
  /** Designations in crew order, e.g. "AG-03", like the scene's catalogue codes. */
  const code = (i: number) => `AG-${String(i + 1).padStart(2, '0')}`;
</script>

<ol class="team">
  <Chamfer tag="li" accent>
    <article class="card lead" aria-labelledby="agent-lead">
      <p class="label">AG-00 · {lead.tool}</p>
      <h3 id="agent-lead">{lead.name}</h3>
      <p class="work">{team.leadWork}</p>
      <p class="scale">{lead.scale}</p>
      <p class="aside">{team.observation}</p>
    </article>
  </Chamfer>
  {#each crew as agent, i (agent.name)}
    <Chamfer tag="li">
      <article class="card" aria-labelledby="agent-{agent.name}">
        <p class="label">{code(i)} · {agent.tool}</p>
        <h3 id="agent-{agent.name}">{agent.name}</h3>
        <ul class="work">
          {#each agent.work as line, j (j)}<li>{line}</li>{/each}
        </ul>
        <p class="scale">{agent.scale}</p>
      </article>
    </Chamfer>
  {/each}
</ol>

<style>
  .team {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: var(--space-3);
  }
  .team > :global(:first-child) {
    grid-column: 1 / -1;
  }
  .card {
    display: grid;
    grid-template-rows: auto auto 1fr auto;
    height: 100%;
  }
  .label {
    margin: 0;
    color: var(--ash);
  }
  h3 {
    margin: var(--space-1) 0 var(--space-2);
    font-family: var(--font-serif);
    font-weight: 500;
    font-size: var(--step-1);
    text-transform: capitalize;
  }
  .work {
    margin: 0 0 var(--space-3);
    padding: 0;
    list-style: none;
    font-size: var(--step--1);
    line-height: 1.5;
    color: var(--parchment);
  }
  .work li + li {
    margin-top: var(--space-2);
    color: var(--ash);
  }
  .scale {
    margin: 0;
    padding-top: var(--space-2);
    border-top: 1px solid var(--seam);
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--data);
  }
  .lead {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
    gap: 0 var(--space-5);
  }
  .lead > :not(.aside) {
    grid-column: 1;
  }
  .lead .work {
    font-family: var(--font-serif);
    font-size: var(--step-0);
  }
  .lead .scale {
    font-size: var(--step-1);
    align-self: end;
  }
  .aside {
    grid-column: 2;
    grid-row: 1 / -1;
    align-self: center;
    margin: 0;
    font-family: var(--font-serif);
    font-style: italic;
    font-size: var(--step-1);
    line-height: 1.45;
    color: var(--parchment);
  }
  @media (max-width: 40rem) {
    .lead {
      grid-template-columns: 1fr;
    }
    .aside {
      grid-column: 1;
      grid-row: auto;
      margin-top: var(--space-4);
    }
  }
</style>
