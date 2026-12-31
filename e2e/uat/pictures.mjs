// Plain pictures for the READMEs, in English and without the step numbers of the UAT evidence.
import { mkdirSync } from 'node:fs';

import { createShop } from '../../scripts/demo/shop.mjs';
import { db } from '../lib/db.mjs';
import { adminDir, adminRequire, adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, ids, test } from './evidence.mjs';

const sharp = adminRequire('sharp');
const folder = `${adminDir}docs/images/`;
const wide = { lang: 'en', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 };

async function save(page, name) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForLoadState('networkidle').catch(() => {});
  // Clerk draws the profile picture last.
  if (page.url().startsWith(adminUrl)) await page.waitForFunction(() => document.querySelector('.cl-userButtonTrigger img')?.complete);
  await page.waitForTimeout(600);
  await sharp(await page.screenshot()).webp({ quality: 88 }).toFile(`${folder}${name}.webp`);
}

test('pictures for the READMEs', async ({ as }) => {
  mkdirSync(folder, { recursive: true });
  const { shop: id, products } = await createShop(db, { ownerId: ids.users.linh, storefrontUrl: storeUrl, lang: 'en' });
  const shop = `${storeUrl}/s/rattan-house`;

  const owner = await as('linh', wide);
  await owner.goto(`${adminUrl}/${id}`);
  await owner.getByRole('heading', { name: 'Monthly revenue' }).waitFor();
  await save(owner, 'dashboard');
  await owner.goto(`${adminUrl}/${id}/products`);
  await owner.locator('tbody tr').first().waitFor();
  await save(owner, 'products');

  const buyer = await as(undefined, wide);
  await buyer.goto(shop);
  await save(buyer, 'storefront');
  await buyer.goto(`${shop}/product/${products.messenger.id}?variant=${products.messenger.variants[0]}`);
  await save(buyer, 'product');
  for (const item of [products.mug, products.cushion]) {
    await buyer.goto(`${shop}/product/${item.id}?variant=${item.variants[0]}`);
    await buyer.getByRole('button', { name: 'Add to cart' }).first().click();
    await expect(buyer.getByRole('banner')).toContainText(/Cart\s*[1-9]/);
  }
  await buyer.goto(`${shop}/cart`);
  const summary = buyer.getByRole('region', { name: 'Order summary' });
  await summary.getByLabel('Discount code').fill('WELCOME10');
  await summary.getByRole('button', { name: 'Apply' }).click();
  await expect(summary).toContainText('$5.20');
  await save(buyer, 'cart');
});
