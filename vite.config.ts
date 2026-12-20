import { sveltekit } from '@sveltejs/kit/vite';
import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [mdsvex({ extensions: ['.md'] }), sveltekit()],
  // Shaders are imported as raw strings: import frag from './planet.frag?raw'
  test: {
    include: ['src/**/*.{test,spec}.{js,ts}']
  }
});
