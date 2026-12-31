import { mkdirSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';

import { signIn, userId } from '../lib/clerk.mjs';
import { db } from '../lib/db.mjs';
import { resultsDir, seedFile, stateFile } from '../lib/env.mjs';
import { seed } from '../lib/seed.mjs';

test('sample data and accounts', async ({ browser }) => {
  mkdirSync(resultsDir, { recursive: true });
  const [owner, platform] = await Promise.all([userId('owner'), userId('platform')]);
  const [ids] = await Promise.all([
    seed({ owner, platform }),
    ...['owner', 'platform'].map((name) => signIn(browser, name, stateFile(name))),
  ]);
  writeFileSync(seedFile, JSON.stringify(ids));
  await db.$disconnect();
});
