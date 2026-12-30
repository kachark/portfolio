import { defineConfig, devices } from '@playwright/test';

/** Tested where GitHub Pages serves it, so a link without its base path fails here. */
const BASE_PATH = '/portfolio';

export default defineConfig({
  webServer: {
    command: 'npm run build && npm run preview',
    env: { BASE_PATH },
    url: `http://localhost:4173${BASE_PATH}/manifest`
  },
  use: { baseURL: `http://localhost:4173${BASE_PATH}/` },
  testDir: 'tests',
  testMatch: /(.+\.)?(test|spec)\.[jt]s/,
  projects: [
    // The installed Chrome, so no browser download is needed for it.
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  ]
});
