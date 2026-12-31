// Runs one part of the test system until it is stopped: node lib/serve.mjs mongo|admin|store
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { adminDir, adminUrl, databaseUrl, mailDir, mailPort, mongoPort, storeDir, storeUrl } from './env.mjs';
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
    ...(mailPort
      ? { GMAIL_ADDRESS: 'not.used@gmail.com', GMAIL_APP_PASSWORD: 'not-used', TEST_SMTP_PORT: String(mailPort) }
      : { GMAIL_ADDRESS: '', GMAIL_APP_PASSWORD: '' }),
    PLATFORM_ADMIN_USER_IDS: await userId(process.env.UAT ? 'nam' : 'platform'),
    ADMIN_APP_URL: adminUrl, STOREFRONT_APP_URL: storeUrl,
  });
}
if (part === 'mail') {
  const [{ SMTPServer }, { simpleParser }] = await Promise.all([import('smtp-server'), import('mailparser')]);
  rmSync(mailDir, { recursive: true, force: true });
  mkdirSync(mailDir, { recursive: true });
  let count = 0;
  new SMTPServer({
    authOptional: true, disabledCommands: ['STARTTLS'],
    onData: (stream, session, done) => simpleParser(stream).then(({ subject, html, from, to }) => {
      const name = String(++count).padStart(3, '0');
      writeFileSync(`${mailDir}${name}.json`, JSON.stringify({ subject, html, from: from.value[0].name, to: to.value[0].address }));
      done();
    }, done),
  }).listen(mailPort, 'localhost');
}
if (part === 'store') startApp(storeDir, '3202', { STOREFRONT_API_URL: `${adminUrl}/api` });
