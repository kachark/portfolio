<script lang="ts">
  // The optimal-transport swarm: a small two-class fleet (amber) is assigned
  // once to a wheeling formation (pale blue). A comms tag announces the
  // maneuver, thin lines flash the matching, then each agent burns, coasts a
  // Clohessy–Wiltshire arc, burns again and falls in alongside its target.
  // After a while the fleet fades and a new round begins.
  import { T, useTask, useThrelte } from '@threlte/core';
  import { HTML } from '@threlte/extras';
  import { onDestroy } from 'svelte';
  import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Color,
    Group,
    LineBasicMaterial,
    LineSegments,
    PerspectiveCamera,
    Points,
    ShaderMaterial,
    Vector3
  } from 'three';
  import { norm, onOrbit, zeroState, type Vec3 } from './swarm/cw';
  import {
    agentAt,
    alongside,
    arrivalOf,
    COUNT,
    holdAt,
    makeAgents,
    makeTargets,
    N,
    nearestMatch,
    plan,
    planCost,
    rng,
    transferOf,
    type Plan,
    type Target
  } from './swarm/scenario';
  import { toP, toR } from '$lib/components/maneuver/formation';
  import { selection } from '../select/selection.svelte';
  import { cabin, dataColor } from '$lib/theme/tokens';
  import { BURN, createFleet } from './swarm/craft';

  const AMBER = new Color(cabin.sodium);
  const BLUE = new Color(dataColor['gas-giant']);

  // Round timeline (seconds from the round's start). The fleet holds station
  // until the swarm is well inside the view, then the tag comes on and the
  // maneuver follows TAG_BEFORE later.
  const MIN_HOLD = 1.5;
  const PENDING = 1e4; // provisional assignment time while waiting to be seen
  const HOLD = 7; // in formation after the last arrival
  const FADE = 1.6;
  const TRAIL = 14; // samples per trail
  const TRAIL_SPAN = 2.2; // seconds of path behind each agent
  const TAG_BEFORE = 1.8; // the comms tag comes on this long before the burn
  const TAG_AFTER = 1.1; // ...and goes off this long after it
  let seed = Math.floor(Math.random() * 1e9);
  const orbits = makeTargets(rng(seed++));
  const targets = orbits.map(alongside);
  // The targets the current round flies to: the wheeling formation, or the
  // slots of a formation commanded from the tactical plot (see below).
  let roundTargets: Target[] = targets;
  let round: Plan = plan(targets, makeAgents(rng(seed++)), 0, PENDING);
  let pending = true;
  let roundEnd = Infinity;
  let time = 0;
  let tagOn = $state(false);
  // Largest impulse of the round: flares scale against it.
  let dvMax = maxBurn(round);

  function endOf(p: Plan) {
    return arrivalOf(p) + HOLD + FADE;
  }
  function maxBurn(p: Plan) {
    return Math.max(
      ...p.agents.map((_, i) => {
        const x = transferOf(p, i);
        return Math.max(norm(x.dv1), norm(x.dv2));
      })
    );
  }

  // Map the CW frame to the object frame: along-track → +X, radial → +Y.
  const put = (buf: Float32Array, k: number, r: Vec3) => {
    buf[k * 3] = r[1];
    buf[k * 3 + 1] = r[0];
    buf[k * 3 + 2] = r[2];
  };

  // --- Points of light -----------------------------------------------------
  const pointMaterial = new ShaderMaterial({
    uniforms: { scale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec3 tint;
      varying vec3 vTint;
      uniform float scale;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * scale / -mv.z, 9.0, 40.0);
        vTint = tint;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float core = smoothstep(0.09, 0.015, r2);
        float halo = exp(-r2 * 10.0) * 0.35;
        gl_FragColor = vec4(vTint * (core * 1.4 + halo), 1.0);
        #include <colorspace_fragment>
      }`,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true
  });

  function pointCloud(count: number) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('tint', new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('size', new BufferAttribute(new Float32Array(count), 1));
    const points = new Points(geometry, pointMaterial);
    points.frustumCulled = false;
    return points;
  }

  const targetPoints = pointCloud(COUNT);
  const fleet = createFleet();
  {
    const size = targetPoints.geometry.getAttribute('size') as BufferAttribute;
    const tint = targetPoints.geometry.getAttribute('tint') as BufferAttribute;
    for (let j = 0; j < COUNT; j++) {
      size.setX(j, 0.13);
      const b = 0.7 + 0.3 * Math.random();
      tint.setXYZ(j, BLUE.r * b, BLUE.g * b, BLUE.b * b);
    }
  }

  // --- Lines: the assignment flash, and short trails ----------------------
  function lines(segments: number) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(segments * 6), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(segments * 6), 3));
    const material = new LineBasicMaterial({
      vertexColors: true,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false
    });
    const object = new LineSegments(geometry, material);
    object.frustumCulled = false;
    return object;
  }
  const links = lines(COUNT);
  const trails = lines(COUNT * (TRAIL - 1));

  // --- Animation ------------------------------------------------------------
  const { renderer, size, camera } = useThrelte();

  const root = new Group();
  const here = new Vector3();
  /** Is the swarm's centre well inside the view (not at the porthole's edge)? */
  function inView() {
    root.getWorldPosition(here).project(camera.current);
    // Allow the starting cluster to clear the manifest on the left.
    return here.z < 1 && here.x > -0.25 && here.x < 0.42 && Math.abs(here.y) < 0.5;
  }

  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // --- Commanded from the scan's tactical plot (select/TacticalPlot) --------
  // A new command re-plans from where each craft is now: they hold station
  // through the comms tag, then fly the optimal assignment to the drawn slots
  // and hold there until the swarm is released.
  let commandId = 0;
  let slots: Vec3[] | null = null;
  const ARC_SAMPLES = 24;

  function follow(id: number, formation: [number, number][]) {
    commandId = id;
    slots = formation.map(toR);
    const agents = round.agents.map((a, i) => ({
      ...a,
      start: { r: agentAt(round, roundTargets, i, time), v: [0, 0, 0] as Vec3 }
    }));
    roundTargets = slots.map(holdAt);
    round = plan(roundTargets, agents, time, TAG_BEFORE);
    pending = false;
    roundEnd = Infinity;
    dvMax = maxBurn(round);
    const p = round;
    selection.swarm.match = p.match;
    selection.swarm.cost = {
      optimal: planCost(p),
      nearest: planCost(p, nearestMatch(p, roundTargets))
    };
    selection.swarm.arcs = p.agents.map((a, i) =>
      Array.from({ length: ARC_SAMPLES + 1 }, (_, k) =>
        toP(agentAt(p, roundTargets, i, p.tAssign + (k / ARC_SAMPLES) * a.transfer))
      )
    );
  }

  function command() {
    const cmd = selection.command;
    if (cmd && cmd.id !== commandId) follow(cmd.id, cmd.formation);
    else if (!cmd && commandId) {
      // Released: hold a moment, fade, and start a fresh round.
      commandId = 0;
      slots = null;
      roundEnd = Math.max(time, arrivalOf(round)) + 2 + FADE;
    }
  }

  /** Tell the plot where everything is (only while someone is looking). */
  function report() {
    if (!selection.locked) return;
    const r = selection.swarm;
    r.agents = round.agents.map((_, i) => toP(agentAt(round, roundTargets, i, time)));
    r.sizes = round.agents.map((a) => a.size);
    r.slots = slots ? slots.map(toP) : orbits.map((o) => toP(onOrbit(o, N, time).r));
    r.phase = pending ? 'idle' : time < arrivalOf(round) ? 'maneuver' : 'holding';
    if (!commandId) {
      r.match = pending ? null : round.match;
      r.arcs = null;
      r.cost = null;
    }
  }

  // Per-frame scratch, so the render loop allocates nothing.
  const position: Vec3 = [0, 0, 0];
  const trailPoint: Vec3 = [0, 0, 0];
  const orbitState = zeroState();
  useTask((delta) => {
    time += Math.min(delta, 0.1);
    command();
    if (time >= roundEnd) {
      roundTargets = targets;
      round = plan(targets, makeAgents(rng(seed++)), time, PENDING);
      pending = true;
      roundEnd = Infinity;
    }
    if (pending && time - round.t0 > MIN_HOLD && inView()) {
      // Agents hold station until tAssign, so re-planning here is seamless.
      round = plan(targets, round.agents, round.t0, time + TAG_BEFORE - round.t0);
      pending = false;
      roundEnd = endOf(round);
      dvMax = maxBurn(round);
    }
    const p = round;
    const tag = time > p.tAssign - TAG_BEFORE && time < p.tAssign + TAG_AFTER;
    if (tag !== tagOn) tagOn = tag;

    const cam = camera.current as PerspectiveCamera;
    const fov = cam.isPerspectiveCamera ? cam.fov : 40;
    pointMaterial.uniforms.scale.value =
      (renderer.getPixelRatio() * size.current.height) / (2 * Math.tan((fov * Math.PI) / 360));

    // Targets wheel continuously (or mark the commanded slots).
    const tPos = targetPoints.geometry.getAttribute('position') as BufferAttribute;
    if (slots) slots.forEach((r, j) => put(tPos.array as Float32Array, j, r));
    else
      orbits.forEach((o, j) =>
        put(tPos.array as Float32Array, j, onOrbit(o, N, time, orbitState).r)
      );
    tPos.needsUpdate = true;
    report();

    // Agents: fade in, coast, arrive, hold, fade out.
    const visible = smooth(p.t0, p.t0 + 1.2, time) * (1 - smooth(roundEnd - FADE, roundEnd, time));
    const lPos = links.geometry.getAttribute('position') as BufferAttribute;
    const lCol = links.geometry.getAttribute('color') as BufferAttribute;
    const trPos = trails.geometry.getAttribute('position') as BufferAttribute;
    const trCol = trails.geometry.getAttribute('color') as BufferAttribute;
    const since = time - p.tAssign;

    p.agents.forEach((a, i) => {
      agentAt(p, roundTargets, i, time, position);
      // Two-impulse transfer: one burn at departure, one at arrival, each
      // flaring opposite its Δv. Sharp ignition, quick cutoff.
      const x = transferOf(p, i);
      const atArrival = since > a.transfer * 0.5;
      const dv = atArrival ? x.dv2 : x.dv1;
      const b = since - (atArrival ? a.transfer : 0);
      const burn =
        b < 0 || b > BURN ? 0 : Math.min(1, b / 0.06) * (1 - smooth(BURN * 0.45, BURN, b));
      const mag = norm(dv) || 1;
      const len = (0.12 + 0.22 * Math.min(1, mag / (dvMax || 1))) * (0.8 + 0.2 * a.size);
      fleet.place(i, position, p, roundTargets, time, burn, len);

      // Assignment flash: quick rise, slow decay, slightly staggered.
      const delay = (i / COUNT) * 0.35;
      const s = since - delay;
      const flash = s < 0 ? 0 : Math.min(1, s / 0.12) * Math.exp(-s / 0.7) * 0.55;
      const k = i * 2;
      lPos.setXYZ(k, position[1], position[0], position[2]);
      lPos.setXYZ(k + 1, tPos.getX(p.match[i]), tPos.getY(p.match[i]), tPos.getZ(p.match[i]));
      lCol.setXYZ(k, AMBER.r * flash, AMBER.g * flash, AMBER.b * flash);
      lCol.setXYZ(k + 1, BLUE.r * flash, BLUE.g * flash, BLUE.b * flash);

      // Trail: the arc just behind the agent, strongest while in transit.
      const transit = since < 0 ? 0 : 1 - smooth(a.transfer, a.transfer + 2.5, since);
      const strength = 0.32 * visible * transit;
      for (let s2 = 0; s2 < TRAIL - 1; s2++) {
        const seg = (i * (TRAIL - 1) + s2) * 2;
        for (let e = 0; e < 2; e++) {
          const back = ((s2 + e) / (TRAIL - 1)) * TRAIL_SPAN;
          const t = Math.max(p.tAssign, time - back);
          agentAt(p, roundTargets, i, t, trailPoint);
          trPos.setXYZ(seg + e, trailPoint[1], trailPoint[0], trailPoint[2]);
          const f = strength * (1 - (s2 + e) / (TRAIL - 1)) ** 1.5;
          trCol.setXYZ(seg + e, AMBER.r * f, AMBER.g * f, AMBER.b * f);
        }
      }
    });
    fleet.update(visible);
    for (const attr of [lPos, lCol, trPos, trCol]) attr.needsUpdate = true;
  });

  onDestroy(() => {
    fleet.dispose();
    for (const o of [targetPoints, links, trails]) o.geometry.dispose();
    pointMaterial.dispose();
    for (const o of [links, trails]) o.material.dispose();
  });
</script>

<T is={root}>
  <T is={trails} />
  <T is={links} />
  <T is={targetPoints} />
  <T is={fleet.group} />
</T>

{#if tagOn}
  <!-- Comms tag: an incoming-message flicker above the swarm. -->
  <HTML position={[0, 1.38, 0]} center pointerEvents="none">
    <p class="label comms" aria-hidden="true">
      <span class="dot"></span>Performing maneuver
    </p>
  </HTML>
{/if}

<style>
  .comms {
    /* Keep a screen-space gap over the uppermost pod at cabin distance. */
    translate: 0 -2.25rem;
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
    backdrop-filter: blur(6px);
    animation: incoming 2.9s steps(1, end) both;
  }
  .dot {
    width: 0.4em;
    height: 0.4em;
    border-radius: 50%;
    background: currentColor;
    animation: blink 0.5s steps(1, end) infinite;
  }
  /* Terminal-style flicker on, steady, then a quick flicker off. */
  @keyframes incoming {
    0% {
      opacity: 0;
    }
    4% {
      opacity: 0.7;
    }
    7% {
      opacity: 0.1;
    }
    10% {
      opacity: 0.9;
    }
    12% {
      opacity: 0.3;
    }
    15% {
      opacity: 1;
    }
    88% {
      opacity: 1;
    }
    91% {
      opacity: 0.2;
    }
    93% {
      opacity: 0.8;
    }
    96% {
      opacity: 0;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes blink {
    50% {
      opacity: 0.2;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .comms,
    .dot {
      animation: none;
    }
  }
</style>
