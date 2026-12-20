import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  extensions: ['.svelte', '.md'],
  preprocess: vitePreprocess(),
  kit: {
    // GitHub Pages: emit a 404.html fallback and serve under /<repo> in production.
    adapter: adapter({ fallback: '404.html' }),
    paths: {
      base: process.argv.includes('dev') ? '' : process.env.BASE_PATH
    }
  }
};

export default config;
