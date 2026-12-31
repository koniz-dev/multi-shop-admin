import { defineConfig } from '@playwright/test';

import { adminUrl, mongoPort, storeUrl } from './lib/env.mjs';

const server = (name, ready) => ({
  command: `node lib/serve.mjs ${name}`,
  ...ready,
  timeout: 90_000,
  stdout: 'pipe',
  gracefulShutdown: { signal: 'SIGTERM', timeout: 3_000 },
});

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.mjs',
  outputDir: 'results/output',
  // One browser at a time by default: with both apps and MongoDB running, more can fill 8 GB of memory.
  workers: Number(process.env.WORKERS ?? 1),
  timeout: 60_000,
  expect: { timeout: 12_000 },
  reporter: [['list'], ['html', { outputFolder: 'results/report', open: 'never' }]],
  use: { channel: 'chrome', viewport: { width: 1280, height: 900 }, actionTimeout: 12_000, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'setup', testMatch: 'setup.mjs' },
    { name: 'tests', dependencies: ['setup'] },
  ],
  webServer: [
    // The first run downloads MongoDB, about 600 MB.
    { ...server('mongo', { port: mongoPort }), timeout: 900_000 },
    server('admin', { url: `${adminUrl}/sign-in` }),
    server('store', { url: storeUrl }),
  ],
});
