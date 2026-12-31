// Plain pictures for the READMEs, without the step numbers. Runs first, while the sample data is untouched.
import { mkdirSync } from 'node:fs';

import { adminDir, adminRequire, adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, ids, test } from './evidence.mjs';

const sharp = adminRequire('sharp');
const folder = `${adminDir}docs/images/`;
const wide = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 };

async function save(page, name) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(600);
  await sharp(await page.screenshot()).webp({ quality: 88 }).toFile(`${folder}${name}.webp`);
}

test('pictures for the READMEs', async ({ as }) => {
  mkdirSync(folder, { recursive: true });
  const shop = `${storeUrl}/s/nha-may`;
  const { messenger, mug, cushion } = ids.products;

  const owner = await as('linh', wide);
  await owner.goto(`${adminUrl}/${ids.shop}`);
  await owner.getByRole('heading', { name: 'Doanh thu theo tháng' }).waitFor();
  await owner.waitForFunction(() => document.querySelector('.cl-userButtonTrigger img')?.complete);
  await save(owner, 'dashboard');
  await owner.goto(`${adminUrl}/${ids.shop}/products`);
  await owner.locator('tbody tr').first().waitFor();
  await owner.waitForFunction(() => document.querySelector('.cl-userButtonTrigger img')?.complete);
  await save(owner, 'products');

  const buyer = await as(undefined, wide);
  await buyer.goto(shop);
  await save(buyer, 'storefront');
  await buyer.goto(`${shop}/product/${messenger.id}?variant=${messenger.variants[0]}`);
  await save(buyer, 'product');
  for (const item of [mug, cushion]) {
    await buyer.goto(`${shop}/product/${item.id}?variant=${item.variants[0]}`);
    await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
    await buyer.getByText(/^Đã thêm/).first().waitFor();
  }
  await buyer.goto(`${shop}/cart`);
  const summary = buyer.getByRole('region', { name: 'Tóm tắt đơn hàng' });
  await summary.getByLabel('Mã giảm giá').fill('CHAOBAN10');
  await summary.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(summary).toContainText('-5,20 $');
  await save(buyer, 'cart');

});
