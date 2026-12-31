import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';

import { createShop } from '../../scripts/demo/shop.mjs';
import { signIn, userId } from '../lib/clerk.mjs';
import { db } from '../lib/db.mjs';
import { adminDir, databaseUrl, resultsDir, seedFile, stateFile, storeUrl } from '../lib/env.mjs';

test('sample shop and accounts', async ({ browser }) => {
  mkdirSync(`${resultsDir}uat`, { recursive: true });
  const users = { linh: await userId('linh'), thu: await userId('thu'), nam: await userId('nam') };
  await db.$runCommandRaw({ dropDatabase: 1 });
  const run = (...args) => execFileSync(process.execPath, args, { cwd: adminDir, env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'pipe' });
  run('node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate');
  const shop = await createShop(db, { ownerId: users.linh, storefrontUrl: storeUrl });

  const day = 864e5;
  const request = (days, data) => db.accessRequest.create({ data: { kind: 'SHOP', locale: 'vi', createdAt: new Date(Date.now() - days * day), ...data } });
  const mail = (kind, days) => ({ kind, status: 'SENT', attempts: 1, sentAt: new Date(Date.now() - days * day) });
  await request(373, {
    submissionKey: 'demo-1', applicantId: users.linh, applicantEmail: 'linh.pham@example.com', status: 'APPROVED', name: 'Nhà Mây', workspaceName: 'Nhà Mây Handmade',
    createdStoreId: shop.shop, createdWorkspaceId: shop.workspace,
    decision: { create: { reviewerId: users.nam, status: 'APPROVED', createdAt: new Date(Date.now() - 372 * day) } }, emails: { create: [mail('NEW_REQUEST', 373), mail('DECISION', 372)] },
  });
  const duplicate = await request(1.2, {
    submissionKey: 'demo-2', applicantId: 'user_demo_khoa', applicantEmail: 'khoa.dinh@example.com', name: 'Nha May Shop', workspaceName: 'Khoa Đinh',
    emails: { create: [mail('NEW_REQUEST', 1.2)] },
  });
  await request(0.3, {
    submissionKey: 'demo-3', applicantId: 'user_demo_an', applicantEmail: 'an.le@example.com', name: 'Đồi Thông Coffee', workspaceName: 'Đồi Thông',
    emails: { create: [mail('NEW_REQUEST', 0.3)] },
  });
  run('scripts/backfill-search.mjs', '--apply');
  for (const name of Object.keys(users)) await signIn(browser, name, stateFile(name));
  writeFileSync(seedFile, JSON.stringify({ ...shop, users, duplicate: duplicate.id }));
  await db.$disconnect();
});
