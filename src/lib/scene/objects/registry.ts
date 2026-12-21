import Poodle from './Poodle.svelte';
import type { Component } from 'svelte';
import type { DriftingEntry, Entry, ObjectId } from '$lib/content/types';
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
  /**
   * 'drift' (default) tumbles across the view; 'flight' flies purposeful
   * routes; 'orbit' circles the planet on a fresh orbit each pass.
   */
  motion?: 'drift' | 'flight' | 'orbit';
  /**
   * Depth band [near, far] (negative z) for drifting. Objects without
   * physical size cues (points of light) belong behind the solid ones, or
   * they read as far away while overlapping nearer things. Default: the
   * DRIFT_NEAR..DRIFT_FAR band from layout.ts.
   */
  depth?: [number, number];
}

/** One component per drifting object. Swap Placeholder for the real model. */
export const objects: Record<ObjectId, ObjectSpec> = {
  satellite: { component: Satellite, radius: 1.45 },
  vehicle: { component: Vehicle, radius: 1.25, motion: 'flight' },
  swarm: { component: Swarm, radius: 2.5, spin: 0, motion: 'orbit' },
  humanoid: { component: Placeholder, radius: 1 },
  poodle: { component: Poodle, radius: 1, spin: 0.035 }
};

export const isObjectId = (id: string | null): id is ObjectId => id !== null && id in objects;
export const isDrifting = (entry: Entry): entry is DriftingEntry => isObjectId(entry.object);
