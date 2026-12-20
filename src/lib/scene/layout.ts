/**
 * Shared scene layout. Every module positions itself from these values, so
 * the planet, the lights and the drifting objects stay consistent.
 *
 * Coordinates: the camera sits at the origin looking down -Z through the
 * porthole. +X is right, +Y is up. Units are arbitrary but consistent.
 */
import { Vector3 } from 'three';

export const CAMERA_FOV = 40;

/** The planet: large and far, partly filling the lower part of the porthole. */
export const PLANET_POSITION = new Vector3(-11, -33, -60);
export const PLANET_RADIUS = 32;

/**
 * Direction the sunlight travels *from* (unit vector pointing at the sun).
 * The sun sits behind and to the upper right, so the planet shows a lit limb
 * and the drifting objects read as silhouettes with a rim of light.
 */
export const SUN_DIRECTION = new Vector3(0.55, 0.35, -0.75).normalize();

/** Drifting objects travel within this depth band (negative Z, nearer first). */
export const DRIFT_NEAR = -7;
export const DRIFT_FAR = -15;

/**
 * Contract for a drifting object component (src/lib/scene/objects/*.svelte):
 * - renders at its own origin, roughly within a sphere of `radius` from the
 *   registry (about 1 for single objects), forward along +X;
 * - uses lit materials (MeshStandardMaterial / MeshPhysicalMaterial) so the
 *   scene lights define the silhouette; no lights of its own;
 * - may animate its own parts with useTask (panels turning, the swarm
 *   regrouping) but never moves or rotates its root: the Drifter does that;
 * - takes no required props.
 */
