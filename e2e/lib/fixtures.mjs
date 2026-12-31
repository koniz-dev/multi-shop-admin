import { readFileSync } from 'node:fs';
import { test as base } from '@playwright/test';

import { allowClerk } from './clerk.mjs';
import { adminUrl, seedFile, stateFile, storeUrl } from './env.mjs';

let seed;
/** The ids written by setup.mjs. */
export const ids = new Proxy({}, { get: (_, key) => (seed ??= JSON.parse(readFileSync(seedFile)))[key] });

export async function open(browser, { user, lang = 'vi', ...options } = {}) {
  const context = await browser.newContext({ storageState: user ? stateFile(user) : undefined, ...options });
  if (user !== undefined) await allowClerk(context);
  await context.addCookies([adminUrl, storeUrl].map((url) => ({ name: 'NEXT_LOCALE', value: lang, url })));
  return context;
}

/** `owner` runs the seeded shops, `platform` approves requests, `buyer` has no account. */
export const test = base.extend(Object.fromEntries([['owner', 'owner'], ['platform', 'platform'], ['buyer', undefined]].map(([name, user]) => [
  name, async ({ browser }, use) => {
    const context = await open(browser, { user });
    context.setDefaultTimeout(12_000);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    await use(page);
    await context.close();
    if (errors.length) throw new Error(`Errors on the page: ${errors.join(' | ')}`);
  },
])));
export { expect } from '@playwright/test';
