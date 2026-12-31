import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, ids, test } from '../lib/fixtures.mjs';

const shop = () => `${adminUrl}/${ids.shop}`;
const submit = (page) => page.locator('form button[type=submit]').click();
const see = (page, text) => expect(page.getByText(text).first()).toBeVisible();

async function removeRow(page, path, name) {
  await page.goto(`${shop()}/${path}`);
  await page.getByRole('button', { name: `Thao tác với ${name}` }).click();
  await page.getByRole('menuitem', { name: 'Xóa' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click();
}

test('colour: check, add, delete', async ({ owner }) => {
  await owner.goto(`${shop()}/colors/new`);
  await submit(owner);
  await see(owner, 'Nhập ít nhất 2 ký tự.');
  await owner.locator('input[name=name]').fill('Xanh rêu');
  await owner.locator('input[name=value]:not([type=color])').fill('#4b5d3a');
  await submit(owner);
  await owner.waitForURL(`${shop()}/colors`);
  await see(owner, 'Xanh rêu');
  await removeRow(owner, 'colors', 'Xanh rêu');
  await see(owner, 'Đã xóa “Xanh rêu”.');
  expect(await db.color.count({ where: { name: 'Xanh rêu' } })).toBe(0);
});

test('things in use cannot be deleted', async ({ owner }) => {
  await removeRow(owner, 'colors', 'Nâu da bò');
  await see(owner, 'Màu này đang được phiên bản sản phẩm sử dụng.');
  await removeRow(owner, 'billboards', 'Đồ da, giày và những món nhỏ cho góc nhà');
  await see(owner, /Banner này đang dùng ở trang chủ/);
  await owner.goto(`${shop()}/settings`);
  await owner.getByRole('button', { name: 'Xóa shop' }).click();
  const confirm = owner.getByRole('dialog').getByRole('button', { name: 'Xóa shop' });
  await expect(confirm).toBeDisabled();
  await owner.getByRole('dialog').getByRole('textbox').fill('Nhà Mây');
  await confirm.click();
  await see(owner, /Shop còn hàng hóa hoặc đơn hàng/);
  expect(await db.store.count({ where: { id: ids.shop } })).toBe(1);
});

test('product and its variants', async ({ owner }) => {
  await owner.goto(`${shop()}/products/new`);
  await owner.locator('input[name=name]').fill('Túi vải canvas');
  await owner.locator('textarea').fill('Vải canvas 16 oz, quai dài 60 cm.');
  await owner.locator('form').getByRole('combobox').nth(1).click();
  await owner.getByRole('option', { name: 'Túi & phụ kiện' }).click();
  await submit(owner);
  await owner.waitForURL(/variants\/new/);
  expect((await db.product.findFirst({ where: { name: 'Túi vải canvas' } })).searchText).toBe('tui vai canvas');

  await owner.goto(`${shop()}/products/${ids.product}/variants/new?from=${ids.bag}`);
  const boxes = owner.locator('form').getByRole('combobox');
  const choose = async (index, name) => { await boxes.nth(index).click(); await owner.getByRole('option', { name, exact: true }).click(); };
  await choose(0, 'Nâu da bò');
  await choose(1, 'S');
  await owner.locator('input[name=stock]').fill('5');
  await owner.getByRole('button', { name: 'Gợi ý' }).click();
  await expect(owner.locator('input[name=sku]')).not.toHaveValue('');
  await submit(owner);
  await see(owner, /đã có phiên bản với màu và kích cỡ này|đã được dùng/);
  await choose(1, '41');
  await owner.getByRole('button', { name: 'Gợi ý' }).click();
  await submit(owner);
  await owner.waitForURL((url) => !url.pathname.includes('/variants/'));
  expect(await db.productVariant.count({ where: { productId: ids.product } })).toBe(4);
});

test('photo upload', async ({ owner }) => {
  test.skip(!process.env.UPLOAD, 'Adds a photo to the real Cloudinary account. Set UPLOAD=1 to run it.');
  const photo = Buffer.from(await (await fetch('https://res.cloudinary.com/demo/image/upload/w_800/samples/ecommerce/leather-bag-gray.jpg')).arrayBuffer());
  await owner.goto(`${shop()}/products/${ids.watchProduct}/variants/${ids.watch}`);
  const count = await db.image.count({ where: { variantId: ids.watch } });
  await owner.getByRole('button', { name: 'Thêm ảnh' }).click();
  const widget = owner.frameLocator('iframe[src*="cloudinary.com"]').first();
  await widget.locator('input[type=file]').first().setInputFiles({ name: 'cap-da.jpg', mimeType: 'image/jpeg', buffer: photo });
  await owner.getByRole('button', { name: `Gỡ ảnh ${count + 1}` }).waitFor({ state: 'attached', timeout: 30_000 });
  await widget.getByRole('button', { name: 'Xong' }).click();
  await owner.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await owner.waitForURL((url) => !url.pathname.includes('/variants/'));
  expect(await db.image.count({ where: { variantId: ids.watch } })).toBe(count + 1);
});
