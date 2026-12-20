import type { Component } from 'svelte';
import type { ObjectId } from '$lib/content/types';
import Placeholder from './Placeholder.svelte';
import Satellite from './Satellite.svelte';
import Swarm from './Swarm.svelte';
import Vehicle from './Vehicle.svelte';

export interface ObjectSpec {
  component: Component;
  /** Approximate bounding radius; sizes the click target and spacing. */
  radius: number;
  /** Tumble multiplier; 0 keeps the object facing the camera. Default 1. */
  spin?: number;
  /** 'drift' (default) tumbles across the view; 'flight' flies purposeful routes. */
  motion?: 'drift' | 'flight';
}

/** One component per drifting object. Swap Placeholder for the real model. */
export const objects: Record<ObjectId, ObjectSpec> = {
  satellite: { component: Satellite, radius: 1.45 },
  vehicle: { component: Vehicle, radius: 1.25, motion: 'flight' },
  swarm: { component: Swarm, radius: 2.5, spin: 0 },
  humanoid: { component: Placeholder, radius: 1 },
  poodle: { component: Placeholder, radius: 1 }
};
