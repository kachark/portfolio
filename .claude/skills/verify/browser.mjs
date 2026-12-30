#!/usr/bin/env node
/**
 * A real browser on the running site, with the scene under control.
 *
 * As a library, `visit()` hands you an ordinary Playwright page. By default the
 * page's clock is stopped and Math.random is seeded, so the same steps give the
 * same picture: time moves only through `page.advance(ms)`.
 *
 * It looks at the checkout this file is in. A dev server on :5173 is used only if
 * it serves this checkout; otherwise one is started for the run. BASE_URL points
 * it somewhere else on purpose; `built` looks at the production build instead.
 *
 *   import { visit } from '<repo>/.claude/skills/verify/browser.mjs';
 *   await visit('/?planet=1234', { size: 'phone' }, async (page) => {
 *     await page.advance(8000);
 *     await page.screenshot({ path: '/tmp/a.png' });
 *   });
 *
 * From a shell: `shot`, `diff` and `perf`; run without arguments for usage.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, devices, webkit } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const VITE = join(ROOT, 'node_modules/vite/bin/vite.js');
/** Where GitHub Pages serves the site from (see .github/workflows/deploy.yml). */
const PRODUCTION_PATH = '/portfolio';

const phone = {
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent: devices['iPhone 13'].userAgent
};
export const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  /** What a laptop's own display renders: four times the pixels of desktop. */
  retina: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  narrow: { viewport: { width: 1000, height: 900 } },
  phone: { ...phone, viewport: { width: 390, height: 844 } },
  'phone-small': { ...phone, viewport: { width: 320, height: 568 } },
  'phone-landscape': { ...phone, viewport: { width: 844, height: 390 } }
};

/** The real GPU: Chrome's default headless renderer is software and far slower. */
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const UNCAPPED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

/**
 * One WebGL browser at a time on this machine, across worktrees: several at
 * once have frozen it. The lock names its owner, so a crash can't strand it.
 */
async function lock() {
  const file = join(tmpdir(), 'portfolio-browser.lock');
  for (let waited = 0; ; waited++) {
    try {
      writeFileSync(file, String(process.pid), { flag: 'wx' });
      return () => rmSync(file, { force: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    const owner = Number(readFileSync(file, 'utf8').trim() || 0);
    if (owner && !alive(owner)) rmSync(file, { force: true });
    else {
      if (waited === 5) console.error(`waiting for the browser held by process ${owner}`);
      await sleep(1000);
    }
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

/** Whether a dev server serves this checkout: Vite only shares its own files. */
async function servesUs(url) {
  try {
    return (await fetch(`${url}/@fs${join(ROOT, 'src/lib/theme/tokens.ts')}`)).ok;
  } catch {
    return false;
  }
}

const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

/** The site to look at, and how to stop it if it was started here. */
async function serve(built) {
  const given = process.env.BASE_URL?.replace(/\/$/, '');
  if (given) {
    if (built) throw new Error('BASE_URL and built are two different sites: choose one');
    if (!(await servesUs(given))) console.error(`note: ${given} is not this checkout (${ROOT})`);
    return { url: given, stop() {} };
  }
  const usual = 'http://localhost:5173';
  if (!built && (await servesUs(usual))) return { url: usual, stop() {} };

  const env = { ...process.env, ...(built && { BASE_PATH: PRODUCTION_PATH }) };
  if (built) {
    const build = spawnSync(process.execPath, [VITE, 'build'], { cwd: ROOT, env });
    if (build.status) throw new Error(`the build failed:\n${build.stderr}`);
  }
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [VITE, built ? 'preview' : 'dev', '--port', String(port), '--strictPort'],
    { cwd: ROOT, env, stdio: 'ignore' }
  );
  const stop = () => child.kill();
  process.once('exit', stop);
  const url = `http://localhost:${port}${built ? PRODUCTION_PATH : ''}`;
  for (let tries = 0; tries < 100; tries++) {
    if (child.exitCode !== null) break;
    if (
      await fetch(`${url}/manifest`).then(
        (r) => r.ok,
        () => false
      )
    )
      return { url, stop };
    await sleep(200);
  }
  stop();
  throw new Error(`the server for ${ROOT} did not start`);
}

/** Runs in the page before any of its scripts: a seeded Math.random (mulberry32). */
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The site each open browser is looking at. */
const sites = new WeakMap();

/**
 * Runs in the page: carries CSS and Web Animations along with the stopped clock.
 * They ignore the page's timers, so left alone they would run in real time.
 */
function stepAnimations(ms) {
  const seen = (window.__steppedAnimations ??= new WeakSet());
  for (const animation of document.getAnimations()) {
    if (animation.playState !== 'running' && !seen.has(animation)) continue;
    const from = seen.has(animation) ? animation.currentTime : 0;
    seen.add(animation);
    animation.pause();
    const end = animation.effect?.getComputedTiming().endTime ?? 0;
    if (from + ms >= end) animation.finish();
    else animation.currentTime = from + ms;
  }
}

/**
 * Move the page's time on by `ms`, in steps. Between steps the page gets a real
 * moment for what the clock doesn't govern, and time waits for its requests.
 */
async function advance(page, pending, ms) {
  const STEP = 100;
  for (let left = ms; left > 0; left -= STEP) {
    const step = Math.min(STEP, left);
    await page.clock.runFor(step);
    await page.evaluate(stepAnimations, step);
    for (let waited = 0; pending.size && waited < 5000; waited += 10) await sleep(10);
  }
}

/** Launch one browser (holding the lock) for as many visits as `use` makes. */
export async function browse(
  { engine = 'chrome', uncapped = false, built = false, args = [] } = {},
  use
) {
  const unlock = await lock();
  let browser;
  let site;
  try {
    site = await serve(built);
    browser =
      engine === 'webkit'
        ? await webkit.launch()
        : await chromium.launch({
            channel: 'chrome',
            args: [...GPU, ...(uncapped ? UNCAPPED : []), ...args]
          });
    sites.set(browser, site.url);
    return await use(browser);
  } finally {
    await browser?.close();
    site?.stop();
    unlock();
  }
}

/**
 * Open `path` and pass the page to `use`. Options: size (a SIZES name or
 * Playwright context options), seed (which traffic passes the window), live
 * (real time and randomness), context (extra context options, such as
 * reducedMotion or javaScriptEnabled), engine, built, args (for Chrome), or an open `browser` from browse().
 * Console errors, warnings and failed requests are collected in page.problems.
 */
export async function visit(path, options, use) {
  const { size = 'desktop', seed = 1, live = false, context: extra, browser } = options;
  if (!browser) return browse(options, (b) => visit(path, { ...options, browser: b }, use));

  const context = await browser.newContext({
    ...(typeof size === 'string' ? SIZES[size] : size),
    ...extra
  });
  try {
    const page = await context.newPage();
    page.problems = [];
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) page.problems.push(`${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => page.problems.push(`uncaught: ${e.message}`));
    const pending = new Set();
    page.on('request', (r) => pending.add(r));
    page.on('requestfinished', (r) => pending.delete(r));
    page.on('requestfailed', (r) => {
      pending.delete(r);
      page.problems.push(`failed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) page.problems.push(`${r.status()}: ${r.url()}`);
    });

    if (live) page.advance = (ms) => page.waitForTimeout(ms);
    else {
      await page.addInitScript(seedRandom, seed);
      const start = new Date('2026-01-01T12:00:00Z');
      await page.clock.install({ time: start });
      await page.clock.pauseAt(new Date(+start + 1000));
      page.advance = (ms) => advance(page, pending, ms);
    }
    await page.goto(sites.get(browser) + path, { waitUntil: 'networkidle' });
    return await use(page);
  } finally {
    await context.close();
  }
}

/**
 * Compare two PNGs of the same size. `limit` is the largest channel difference
 * (0-255) still counted as equal. The picture shows changes over a dimmed B.
 */
export async function diff(a, b, out, limit = 8) {
  const url = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const result = await page.evaluate(
      async ([a, b, limit]) => {
        const read = async (src) => {
          const image = Object.assign(new Image(), { src });
          await image.decode();
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0);
          return { canvas, context, pixels: context.getImageData(0, 0, image.width, image.height) };
        };
        const [one, two] = [await read(a), await read(b)];
        const { width, height } = two.pixels;
        if (one.pixels.width !== width || one.pixels.height !== height)
          return { error: 'the pictures differ in size' };
        const p = one.pixels.data;
        const q = two.pixels.data;
        let changed = 0;
        let [x0, y0, x1, y1] = [width, height, -1, -1];
        for (let i = 0; i < q.length; i += 4) {
          const gap = Math.max(
            Math.abs(p[i] - q[i]),
            Math.abs(p[i + 1] - q[i + 1]),
            Math.abs(p[i + 2] - q[i + 2])
          );
          if (gap > limit) {
            changed++;
            const x = (i / 4) % width;
            const y = Math.floor(i / 4 / width);
            [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
            [q[i], q[i + 1], q[i + 2]] = [255, 0, 255];
          } else for (let c = 0; c < 3; c++) q[i + c] *= 0.35;
        }
        two.context.putImageData(two.pixels, 0, 0);
        const bytes = new Uint8Array(await (await two.canvas.convertToBlob()).arrayBuffer());
        return {
          changed,
          share: changed / (width * height),
          box: changed ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null,
          png: bytes.toBase64?.() ?? btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join(''))
        };
      },
      [url(a), url(b), limit]
    );
    if (result.error) throw new Error(result.error);
    const { png, ...summary } = result;
    if (out) writeFileSync(out, Buffer.from(png, 'base64'));
    return summary;
  } finally {
    await browser.close();
  }
}

/**
 * How heavy the production build is: what it loads, how long the page is stuck
 * while starting, and frame times with the frame-rate cap off, so a costlier
 * scene shows up. Other work on the machine disturbs it: repeat before believing it.
 */
export async function perf(path, { size = 'retina', seconds = 6 } = {}) {
  return visit(path, { size, live: true, uncapped: true, built: true }, async (page) => {
    await page.waitForTimeout(5000);
    return page.evaluate(async (ms) => {
      const loadedKB = performance
        .getEntriesByType('resource')
        .reduce((sum, r) => sum + r.decodedBodySize / 1024, 0);
      const longTasks = await new Promise((done) => {
        new PerformanceObserver((list) => done(list.getEntries())).observe({
          type: 'longtask',
          buffered: true
        });
        setTimeout(() => done([]), 200);
      });
      const times = [];
      await new Promise((done) => {
        const start = performance.now();
        let last = start;
        requestAnimationFrame(function frame(now) {
          times.push(now - last);
          last = now;
          if (now - start < ms) requestAnimationFrame(frame);
          else done();
        });
      });
      times.shift();
      times.sort((a, b) => a - b);
      const at = (q) => +times[Math.floor(times.length * q)].toFixed(2);
      return {
        loadedKB: Math.round(loadedKB),
        stuckMs: Math.round(longTasks.reduce((sum, t) => sum + t.duration, 0)),
        frameMs: { median: at(0.5), p95: at(0.95), p99: at(0.99) }
      };
    }, seconds * 1000);
  });
}

const USAGE = `browser.mjs shot <path>... [--size name,name] [--at ms] [--seed n]
                   [--out dir] [--engine chrome|webkit] [--reduced] [--built]
browser.mjs diff <a.png> <b.png> [--out diff.png]
browser.mjs perf <path> [--size retina]
Sizes: ${Object.keys(SIZES).join(', ')}
BASE_URL looks at another server instead of this checkout.`;

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      size: { type: 'string' },
      at: { type: 'string', default: '8000' },
      seed: { type: 'string', default: '1' },
      out: { type: 'string' },
      engine: { type: 'string', default: 'chrome' },
      reduced: { type: 'boolean', default: false },
      built: { type: 'boolean', default: false }
    }
  });
  const [command, ...args] = positionals;

  if (command === 'shot' && args.length) {
    const out = values.out ?? join(tmpdir(), 'portfolio-shots');
    mkdirSync(out, { recursive: true });
    await browse({ engine: values.engine, built: values.built }, async (browser) => {
      for (const path of args)
        for (const size of (values.size ?? 'desktop').split(',')) {
          if (!SIZES[size]) throw new Error(`unknown size "${size}"`);
          const options = {
            browser,
            size,
            seed: Number(values.seed),
            context: { reducedMotion: values.reduced ? 'reduce' : 'no-preference' }
          };
          await visit(path, options, async (page) => {
            await page.advance(Number(values.at));
            const name = path.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home';
            const file = join(out, `${name}-${size}.png`);
            await page.screenshot({ path: file, animations: 'disabled' });
            console.log(file, page.problems.length ? page.problems : '');
          });
        }
    });
  } else if (command === 'diff' && args.length === 2) {
    const out = values.out ?? join(dirname(args[1]), `diff-${basename(args[1])}`);
    console.log({ ...(await diff(args[0], args[1], out)), picture: out });
  } else if (command === 'perf' && args.length === 1) {
    console.log(await perf(args[0], { size: values.size }));
  } else {
    console.error(USAGE);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
