import { getContext, setContext } from 'svelte';
import { planetFromSeed, type PlanetKind } from '../../planet/params';
import { dataColor } from '$lib/theme/tokens';

const key = Symbol('fleet color');
type ReadKind = () => PlanetKind;

export function provideFleetColor(kind: ReadKind) {
  setContext(key, kind);
}

export function fleetColor() {
  const readKind = getContext<ReadKind | undefined>(key);
  // The standalone object lab uses seed 1 for lighting.
  const labKind = planetFromSeed(1).kind;
  return () => dataColor[readKind?.() ?? labKind];
}
