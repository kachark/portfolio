<script lang="ts">
  // The optimal-transport swarm: a heterogeneous fleet (amber) is assigned
  // once to a wheeling formation (pale blue). Thin lines flash the matching,
  // then each agent coasts a Clohessy–Wiltshire arc and falls in alongside
  // its target. After a while the fleet fades and a new round begins.
  import { T, useTask, useThrelte } from '@threlte/core';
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
    Quaternion,
    ShaderMaterial
  } from 'three';
  import { onOrbit, type Vec3 } from './swarm/cw';
  import {
    agentAt,
    COUNT,
    makeAgents,
    makeTargets,
    N,
    plan,
    rng,
    type Plan
  } from './swarm/scenario';

  const AMBER = new Color('#e2a65a');
  const BLUE = new Color('#9cc3e6');

  // Round timeline (seconds from the round's start).
  const FIRST_LEAD = 6; // first round: assign once the swarm is in view
  const LEAD = 2.2;
  const HOLD = 7; // in formation after the last arrival
  const FADE = 1.6;
  const TRAIL = 14; // samples per trail
  const TRAIL_SPAN = 2.2; // seconds of path behind each agent

  let seed = Math.floor(Math.random() * 1e9);
  const targets = makeTargets(rng(seed++));
  let round: Plan = plan(targets, makeAgents(rng(seed++)), 0, FIRST_LEAD);
  let roundEnd = endOf(round);
  let time = 0;

  function endOf(p: Plan) {
    return p.tAssign + Math.max(...p.agents.map((a) => a.transfer)) + HOLD + FADE;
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
        gl_PointSize = clamp(size * scale / -mv.z, 3.5, 40.0);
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
  const agentPoints = pointCloud(COUNT);
  {
    const size = targetPoints.geometry.getAttribute('size') as BufferAttribute;
    const tint = targetPoints.geometry.getAttribute('tint') as BufferAttribute;
    for (let j = 0; j < COUNT; j++) {
      size.setX(j, 0.06);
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
  const tmp = new Float32Array(3);

  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // The Drifter tumbles its root; a formation seen edge-on hides the matching,
  // so this inner group undoes the tumble and keeps the swarm facing us.
  const facing = new Group();
  const parentTurn = new Quaternion();

  useTask((delta) => {
    if (facing.parent)
      facing.quaternion.copy(facing.parent.getWorldQuaternion(parentTurn).invert());
    time += Math.min(delta, 0.1);
    if (time >= roundEnd) {
      round = plan(targets, makeAgents(rng(seed++)), time, LEAD);
      roundEnd = endOf(round);
    }
    const p = round;

    const cam = camera.current as PerspectiveCamera;
    const fov = cam.isPerspectiveCamera ? cam.fov : 40;
    pointMaterial.uniforms.scale.value =
      (renderer.getPixelRatio() * size.current.height) / (2 * Math.tan((fov * Math.PI) / 360));

    // Targets wheel continuously.
    const tPos = targetPoints.geometry.getAttribute('position') as BufferAttribute;
    targets.forEach((o, j) => put(tPos.array as Float32Array, j, onOrbit(o, N, time).r));
    tPos.needsUpdate = true;

    // Agents: fade in, coast, arrive, hold, fade out.
    const visible = smooth(p.t0, p.t0 + 1.2, time) * (1 - smooth(roundEnd - FADE, roundEnd, time));
    const aPos = agentPoints.geometry.getAttribute('position') as BufferAttribute;
    const aTint = agentPoints.geometry.getAttribute('tint') as BufferAttribute;
    const aSize = agentPoints.geometry.getAttribute('size') as BufferAttribute;
    const lPos = links.geometry.getAttribute('position') as BufferAttribute;
    const lCol = links.geometry.getAttribute('color') as BufferAttribute;
    const trPos = trails.geometry.getAttribute('position') as BufferAttribute;
    const trCol = trails.geometry.getAttribute('color') as BufferAttribute;
    const since = time - p.tAssign;

    p.agents.forEach((a, i) => {
      put(aPos.array as Float32Array, i, agentAt(p, targets, i, time));
      aSize.setX(i, 0.055 * a.size);
      const glow = visible * (0.75 + 0.25 * a.size * 0.5);
      aTint.setXYZ(i, AMBER.r * glow, AMBER.g * glow, AMBER.b * glow);

      // Assignment flash: quick rise, slow decay, slightly staggered.
      const delay = (i / COUNT) * 0.35;
      const s = since - delay;
      const flash = s < 0 ? 0 : Math.min(1, s / 0.12) * Math.exp(-s / 0.7) * 0.55;
      const k = i * 2;
      lPos.setXYZ(k, aPos.getX(i), aPos.getY(i), aPos.getZ(i));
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
          put(tmp, 0, agentAt(p, targets, i, t));
          trPos.setXYZ(seg + e, tmp[0], tmp[1], tmp[2]);
          const f = strength * (1 - (s2 + e) / (TRAIL - 1)) ** 1.5;
          trCol.setXYZ(seg + e, AMBER.r * f, AMBER.g * f, AMBER.b * f);
        }
      }
    });
    for (const attr of [aPos, aTint, aSize, lPos, lCol, trPos, trCol]) attr.needsUpdate = true;
  });

  onDestroy(() => {
    for (const o of [targetPoints, agentPoints, links, trails]) o.geometry.dispose();
    pointMaterial.dispose();
    links.material.dispose();
    trails.material.dispose();
  });
</script>

<T is={facing}>
  <T is={trails} />
  <T is={links} />
  <T is={targetPoints} />
  <T is={agentPoints} />
</T>
