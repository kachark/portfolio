/**
 * The cabin palette (design board DL-06, "a warm room in a cold void").
 * One source for CSS (see app.css custom properties) and three.js materials.
 * Values were chosen in OKLCH (noted per token) and are stored as sRGB hex,
 * which both CSS and three.Color accept.
 */
import type { PlanetKind } from '$lib/scene/planet/params';

export const cabin = {
  soot: '#130e0a', // L.17 hull, page ground
  umber: '#241c17', // L.24 panels, dash, cards
  seam: '#453b33', // L.36 edges, hairlines
  walnut: '#4d3020', // L.34 trim, dash shelf
  cognac: '#854827', // L.47 worn leather
  brass: '#b89a5a', // L.70 fixtures, fasteners
  parchment: '#ebe4d4', // primary ink (15:1 on soot)
  ash: '#a69d93', // labels, codes (7.1:1)
  sodium: '#f3a949', // lamps, active, focus: physical light only
  signal: '#fb6c2b', // target lock box
  alert: '#de3d34', // the single status light
  pothos: '#4b853e'
} as const;

/**
 * Projected data (holograms, plots, the site's link colour) takes the
 * planet's complement in OKLCH, lightness 0.80-0.86, pushed out of the lamp
 * hue band so data never reads as light. All are above 9:1 on soot.
 */
export const dataColor: Record<PlanetKind, string> = {
  terran: '#8eeb92', // phosphor green
  'gas-giant': '#abc3ff', // periwinkle
  volcanic: '#79e4f0', // cyan
  ice: '#fda0a3' // coral
};
