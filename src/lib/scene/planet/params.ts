/**
 * Planet parameters from a seed. Owned by the planet work: replace freely,
 * but keep the exported names and the PlanetParams fields the shell uses
 * (seed, kind, designation, atmosphere).
 */
export type PlanetKind = 'terran' | 'gas-giant' | 'volcanic' | 'ice';

export const PLANET_KINDS: PlanetKind[] = ['terran', 'gas-giant', 'volcanic', 'ice'];

export interface PlanetParams {
  seed: number;
  kind: PlanetKind;
  /** Catalogue-style name shown in the porthole readout, e.g. "KX-482b". */
  designation: string;
  /** Atmosphere / scattered-light colour, also used to tint the fill light. */
  atmosphere: string;
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function planetFromSeed(seed: number): PlanetParams {
  const r = rng(seed);
  const kind = PLANET_KINDS[Math.floor(r() * PLANET_KINDS.length)];
  const letters = 'BCDFGHJKLMNPRSTVXZ';
  const pick = () => letters[Math.floor(r() * letters.length)];
  const designation = `${pick()}${pick()}-${100 + Math.floor(r() * 900)}${'bcde'[Math.floor(r() * 4)]}`;
  const atmosphere = {
    terran: '#7fb2ff',
    'gas-giant': '#e8c79a',
    volcanic: '#ff7a3d',
    ice: '#bfe6ff'
  }[kind];
  return { seed, kind, designation, atmosphere };
}

export function randomSeed() {
  return 1 + Math.floor(Math.random() * 1e6);
}
