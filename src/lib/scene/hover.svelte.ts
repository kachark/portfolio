/**
 * Shared UI state between the page, the cabin and the objects outside.
 * `hovered` is the slug under the pointer (an object outside, or a row of the
 * hologram manifest); the matching object brightens its label.
 */
export const ship = $state<{ hovered: string | null }>({ hovered: null });
