// Runs one part of the test system until it is stopped: node lib/serve.mjs mongo|admin|store
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { adminDir, adminUrl, databaseUrl, mongoPort, storeDir, storeUrl } from './env.mjs';
import { userId } from './clerk.mjs';

const children = [];
const stop = () => { for (const child of children) child.kill(); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
const run = (...args) => {
  const child = spawn(...args);
  children.push(child);
  child.on('exit', (code) => process.exit(code ?? 1));
  return child;
};

function startApp(dir, port, env) {
  if (!existsSync(`${dir}.next/BUILD_ID`)) throw new Error(`Run "npm run build" in ${dir} first`);
  run(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port], { cwd: dir, env: { ...process.env, ...env }, stdio: 'inherit' });
}

const part = process.argv[2];
if (part === 'mongo') {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server-core');
  await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ port: mongoPort }],
    binary: { version: '7.0.24', downloadDir: fileURLToPath(new URL('../node_modules/.cache/mongodb-binaries', import.meta.url)) },
  });
  setInterval(() => {}, 1e6);
}
if (part === 'admin') {
  // The Stripe CLI delivers sandbox events to this computer, the way the real webhook does online.
  const secret = execFileSync('stripe', ['listen', '--print-secret'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  run('stripe', ['listen', '--forward-to', `${adminUrl}/api/webhook`, '--events', [
    'checkout.session.completed', 'checkout.session.expired', 'refund.created', 'refund.updated', 'refund.failed',
  ].join(',')], { stdio: 'ignore' });
  startApp(adminDir, '3100', {
    DATABASE_URL: databaseUrl,
    STRIPE_WEBHOOK_SECRET: secret,
    // No email leaves the tests.
    GMAIL_ADDRESS: '', GMAIL_APP_PASSWORD: '',
    PLATFORM_ADMIN_USER_IDS: await userId('platform'),
    ADMIN_APP_URL: adminUrl, STOREFRONT_APP_URL: storeUrl,
  });
}
if (part === 'store') startApp(storeDir, '3202', { STOREFRONT_API_URL: `${adminUrl}/api` });
