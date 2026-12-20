import type { Component } from 'svelte';
import type { ObjectId } from '$lib/content/types';
import Placeholder from './Placeholder.svelte';
import Swarm from './Swarm.svelte';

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
  satellite: { component: Placeholder, radius: 1 },
  vehicle: { component: Placeholder, radius: 1 },
  swarm: { component: Swarm, radius: 2.5, spin: 0 },
  humanoid: { component: Placeholder, radius: 1 },
  poodle: { component: Placeholder, radius: 1 }
};
