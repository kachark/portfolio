/**
 * The hologram look for the scan: the same object component, re-skinned as
 * projected light. A Fresnel edge, fine scanlines and a slow sweep band, in
 * the planet's data colour, plus a faint wireframe of each part's hard edges.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  ShaderMaterial,
  type Object3D
} from 'three';

export interface Holo {
  surface: ShaderMaterial;
  edges: LineBasicMaterial;
  /** Seconds; drives the sweep and flicker. */
  tick(time: number, power: number): void;
  /** Re-skin every mesh under root (cheap to call each frame). */
  apply(root: Object3D): void;
  dispose(): void;
}

export function hologram(color: string, radius: number, reduced: boolean): Holo {
  const tint = new Color(color);
  const surface = new ShaderMaterial({
    uniforms: {
      tint: { value: tint },
      time: { value: 0 },
      power: { value: 1 },
      radius: { value: radius },
      sweep: { value: reduced ? 0 : 1 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vY;
      uniform float radius;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * world;
        vNormal = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
        vView = -mv.xyz;
        vY = world.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float time;
      uniform float power;
      uniform float radius;
      uniform float sweep;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vY;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float fresnel = pow(1.0 - facing, 2.4);
        float lines = 0.55 + 0.45 * step(0.5, fract(vY * 260.0));
        float band = sweep * exp(-pow((fract(vY / (radius * 2.6) - time * 0.22) - 0.5) * 9.0, 2.0));
        float a = (0.05 + 0.75 * fresnel) * lines + 0.35 * band;
        float flicker = 0.94 + 0.06 * sin(time * 47.0);
        gl_FragColor = vec4(tint * a * power * flicker, 1.0);
      }`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false
  });
  const edges = new LineBasicMaterial({
    color: tint,
    transparent: true,
    opacity: 0.28,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });
  const made: { geometry: EdgesGeometry }[] = [];

  return {
    surface,
    edges,
    tick(time, power) {
      surface.uniforms.time.value = time;
      surface.uniforms.power.value = power;
      edges.opacity = 0.28 * power;
    },
    apply(root) {
      root.traverse((o) => {
        if (o.userData.holo) return;
        if (o instanceof Mesh) {
          if (o.material !== surface) o.material = surface;
          o.castShadow = o.receiveShadow = false;
          if (!o.userData.holoEdges && o.geometry) {
            const geometry = new EdgesGeometry(o.geometry, 28);
            const line = new LineSegments(geometry, edges);
            line.userData.holo = true;
            line.raycast = () => {};
            o.add(line);
            o.userData.holoEdges = true;
            made.push({ geometry });
          }
          o.raycast = () => {};
        }
      });
    },
    dispose() {
      surface.dispose();
      edges.dispose();
      for (const m of made) m.geometry.dispose();
    }
  };
}
