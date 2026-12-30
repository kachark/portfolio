# Working in this repository

Koray Kachar's personal portfolio, built with SvelteKit, Svelte 5, Threlte and three.js.

The site is itself a demonstration of what Koray can do. The experience and the implementation both matter, and the pass mark is that he would be proud to show it.

## Ownership

Own the outcome. Organise the work as you see fit, challenge assumptions, and recommend a better approach when you see one. Explore freely and make promising ideas tangible.

Some decisions belong to Koray; [PRODUCT.md](PRODUCT.md) says which. Bring him a recommendation and enough to judge it by.

## Understanding the project

- [PRODUCT.md](PRODUCT.md): what we are making, for whom, and what matters most
- [DESIGN.md](DESIGN.md): Koray's taste, and the creative direction
- [ARCHITECTURE.md](ARCHITECTURE.md): how the system fits together, and what depends on what
- `STATUS.md`: what is changing now, and what in the site is not a precedent. It is Koray's working note and is not committed, so a fresh clone or worktree won't have it

These inform your judgement; they don't replace it. Experience the site for yourself.

## Establishing that it works

The [verify skill](.claude/skills/verify/SKILL.md) puts the real site in a browser you control: repeatable pictures of a moving scene, comparison, performance, and any Playwright experiment you can think of. Use it to answer questions, not only to confirm answers. Say what you verified and what remains uncertain.

```sh
pnpm dev
pnpm check && pnpm lint
pnpm test:unit --run
pnpm test:integration    # production build, in Chrome and WebKit; once: pnpm exec playwright install webkit
```

## Worth knowing

- This repository is public, including these files.
- Photos carry where they were taken. Strip the metadata before adding one; a unit test checks.
- Notes about one machine belong in `CLAUDE.local.md`, which is not committed. Read it if it exists.

## Keeping this useful

Fix a recurring problem at its source before writing an instruction to work around it. Each fact lives in one file: correct it in the change that makes it untrue, check it against the code, and remove what no longer helps. A fresh agent with no history should be able to do excellent work here.
