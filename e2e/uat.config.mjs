// Takes the numbered screenshots for docs/uat. Files run in order: later ones use the orders made by earlier ones.
process.env.UAT = '1';
const { default: base } = await import('./playwright.config.mjs');
const { mailPort } = await import('./lib/env.mjs');

export default {
  ...base,
  testDir: 'uat',
  testMatch: '*.uat.mjs',
  outputDir: 'results/uat-output',
  timeout: 150_000,
  workers: 1,
  reporter: [['list']],
  projects: [
    { name: 'setup', testMatch: 'setup.mjs' },
    { name: 'uat', dependencies: ['setup'] },
  ],
  webServer: [
    { command: 'node lib/serve.mjs mail', port: mailPort, stdout: 'pipe', gracefulShutdown: { signal: 'SIGTERM', timeout: 3_000 } },
    ...base.webServer,
  ],
};
