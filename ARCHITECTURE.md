# Architecture

At its heart, the site is a collection of entries about Koray's life and work. The ship is an interactive way to experience that collection, and ordinary web pages are another.

It is a SvelteKit and Svelte 5 application, prerendered to static files. The scene is three.js through Threlte. This document explains the relationships that no single file shows; file headers explain the rest.

## How it fits together

- **Content** defines what there is to discover.
- **The scene** gives it a place and a form.
- **The browser interface** handles navigation, reading and controls.

They meet in three places: an entry's slug, the navigation state, and the projection of scene positions onto the screen.

| Where                     | Responsibility                                               |
| ------------------------- | ------------------------------------------------------------ |
| `src/routes/`             | Pages and navigation. `/lab` is a development-only workbench |
| `src/lib/content/`        | Entries, their metadata, and Koray's identity                |
| `src/lib/scene/`          | Planet, objects, cabin, selection and rendering              |
| `src/lib/hud/`            | DOM over the scene                                           |
| `src/lib/theme/tokens.ts` | Colour, for CSS and three.js alike                           |

## Content stands on its own

An entry is one Markdown file with typed front matter in `content/entries/`. The scene, the list and the text pages all read it, and its `object` field says what represents it: something outside (`scene/objects/registry.ts`) or something aboard.

Every entry is prerendered at `/manifest/[slug]`, and the scene is loaded only once WebGL2 is known to work. So the world can be redesigned, or fail, without losing a word or changing an address.

## Navigation owns the open entry

Opening an entry in the ship is a shallow route: `pushState` moves the address to `/manifest/<slug>`, records it in `page.state.entry`, and keeps the scene alive. Back and Escape close it. Opened fresh, the same address is the text page.

`selection.locked` only mirrors that state. Setting it directly lets the interface and the browser's history disagree, and breaks Back and links.

`selection.acquired` is the other half: what has the visitor's attention, before they commit. A pointer or keyboard focus acquires. In the scene, `press()` decides whether a press previews or opens, because touch has no hover and previews on the first tap. Links and list rows open at once.

## The scene and the page meet once

Selectable things register with `track()`. Each frame, `Tracker` projects the acquired and locked ones into screen coordinates in `fixes`, and `Reticle` draws their markers as DOM. A new object gets previews, markers and off-screen pointers by registering, and needs no presentation of its own.

The hologram manifest crosses that line: it is DOM under a 3D transform (`<HTML transform>`), so the browser has to composite text inside the scene. It is missing in Playwright's WebKit and in a snapshot from macOS WebKit, though Mobile Safari in the iOS Simulator draws it, and desktop Safari hasn't been seen either way. Essential text belongs in ordinary DOM.

## Movement and rendering

`Drifter` moves an object through the world, and the object animates only its own parts, so the two never compete for a position. `scene/layout.ts` holds that contract and the coordinates everything shares.

`Grade.svelte` draws the final frame in place of Threlte. Tone mapping happens there, so a material's `toneMapped` has no effect, and additive materials look much brighter than their opacity suggests. Bloom is opt-in per mesh through `glow()`, because a brightness threshold would make the sunlit planet bloom.

`/lab` has other tone mapping and no grade, so judge an object's final look in the ship.

## Delivery

A push to `main` deploys to GitHub Pages, and that workflow runs no checks. Production is served under `/portfolio`: internal links go through `resolve()`, and the integration tests run at that path.

## Smaller things that surprise

- The phone breakpoint is written twice: `COMPACT_QUERY` in `hud/layout.ts`, and by hand in the HUD's media queries.
- `making-of/data.json` is a snapshot of a local database that isn't in the repository. Don't edit it by hand.
