---
name: verify
description: See, drive and measure the real portfolio in a browser. Use to look at the site, check a visible or interactive change, compare before and after, test phones, Safari's engine, reduced motion or the production build, or measure performance.
---

# Verify

`browser.mjs`, beside this file, runs a real browser with the scene under control: the page's clock is stopped and its randomness seeded, so **the same steps produce the same picture** even though the scene moves.

It looks at the checkout it is in, starting a server if none is running.

```sh
B=.claude/skills/verify/browser.mjs
node $B shot '/?planet=1234' --size desktop,narrow,phone --out /tmp/before
node $B diff /tmp/before/planet-1234-desktop.png /tmp/after/planet-1234-desktop.png
node $B perf '/?planet=1234'
```

`shot` prints console errors and failed requests beside each file. Sizes are `desktop`, `retina`, `narrow`, `phone`, `phone-small` and `phone-landscape`. `--at` is how far into the scene to look, in ms; `--seed` changes the traffic outside; `--built` uses the production build at its production path; `--engine webkit` and `--reduced` do what they say. Open the pictures and look at them.

`shot` sees the scene at rest, where bugs are least likely. For anything else, write a script: `visit()` gives you a Playwright page.

```js
import { visit } from '<repo>/.claude/skills/verify/browser.mjs';

await visit('/?planet=1234', { size: 'desktop' }, async (page) => {
  await page.advance(4000);
  await page.getByRole('link', { name: /Apple/ }).focus();
  await page.keyboard.press('Enter');
  await page.advance(1500);
  await page.screenshot({ path: '/tmp/open.png' });
  console.log(page.url(), page.problems, await page.locator('body').ariaSnapshot());
});
```

- **Time moves only through `page.advance(ms)`**, for the scene and for CSS animations. Waiting for real time or a navigation leaves it frozen, so keep advancing.
- `?planet=` picks the planet: 1 is volcanic, 4 ice, 7 terran, 12 a gas giant.
- To see the page without WebGL, use `/?lofi`, or `args: ['--disable-3d-apis']` to remove it for real. Without JavaScript: `context: { javaScriptEnabled: false }`.
- To judge motion, take a sequence of frames, or pass `live: true` for real time and record video through `context`.
- `browse()` shares one browser between visits. `/lab?object=<id>` and `/lab?item=<id>` show one model alone, in the light of a volcanic planet unless you add `&planet=<seed>`.
- To compare with a commit, check it out in a second worktree, `pnpm install`, start its server, and point `BASE_URL` at it. Don't symlink `node_modules`: Vite refuses to serve it.

## How far to trust it

Each of these was measured in December 2026 on an M4 Pro.

- **Pictures.** Repeats nearly always match exactly, even with an entry open. Rarely one differs slightly, so if a difference looks unrelated, capture the baseline twice. Development and production builds match except for the traffic: compare like with like.
- **Motion.** A stopped clock gives perfect, even frames. It cannot show stutter; use `live` or `perf`.
- **`perf`** measures the production build: what it loads (before compression), how long starting up blocks the page, and frame times without the frame-rate cap. It is good for comparing two versions here, and 5 ms of added work per frame showed up as 4.5. It says nothing directly about a visitor's laptop or phone. Other work on the machine has nearly doubled it, so alternate the versions and repeat. `/` took 3.9 to 4.4 ms a frame.
- **Phones** are Chrome at a phone's size, on a laptop's GPU, without the browser's own bars.
- **`--engine webkit`** is close to Safari but not Safari: it omits the hologram manifest, which Mobile Safari draws. For Mobile Safari itself, use a simulator, which reaches `localhost` and takes a while to load the scene:

  ```sh
  xcrun simctl list devices available
  xcrun simctl bootstatus <id> -b && xcrun simctl openurl <id> '<url>'
  xcrun simctl io <id> screenshot /tmp/ios.png && xcrun simctl shutdown <id>
  ```

- **Desktop Safari and real phones** need a person. Say so instead of implying they were covered.

## What good looks like

Look at the whole frame before the part you changed. Ask whether it is good, not only whether it differs from before; DESIGN.md is there to inform that judgement. Include the window shapes, inputs and states your change can affect. Report what you looked at, and what you didn't.
