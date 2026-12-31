import { db } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, ids, open, test } from '../lib/fixtures.mjs';

const see = (page, text) => expect(page.getByText(text).first()).toBeVisible();

test('publish, set shipping, then the platform suspends', async ({ owner, platform, request }) => {
  const settings = `${adminUrl}/${ids.draftShop}/settings`;
  await owner.goto(`${settings}/storefront`);
  await owner.locator('input[name=slug]').fill('nha-may');
  await owner.getByRole('button', { name: 'Xuất bản cửa hàng' }).click();
  await see(owner, /đã có shop dùng/);
  await owner.locator('input[name=slug]').fill('gom-thanh-ha');
  await owner.getByRole('button', { name: 'Xuất bản cửa hàng' }).click();
  await see(owner, 'Cửa hàng đã mở cho khách.');

  await owner.goto(settings);
  const shipping = owner.locator('section', { has: owner.getByRole('heading', { name: 'Phí vận chuyển' }) }).last();
  await shipping.getByLabel('Phí mỗi đơn (USD)').fill('3,5');
  await shipping.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await see(owner, /Nhập giá dạng/);
  await shipping.getByLabel('Phí mỗi đơn (USD)').fill('3.50');
  await shipping.getByLabel('Miễn phí từ (USD)').fill('80');
  await shipping.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await see(owner, 'Đã lưu.');
  const quote = await (await request.get(`${adminUrl}/api/${ids.draftShop}/checkout/quote`)).json();
  expect(quote).toMatchObject({ shipping: { fee: 350, freeFrom: 8000 }, acceptsCodes: false, discount: null });

  await platform.goto(`${adminUrl}/platform/shops/${ids.draftShop}`);
  await platform.getByRole('button', { name: 'Tạm khóa shop' }).click();
  await platform.getByRole('dialog').getByRole('button', { name: /Tạm khóa/ }).click();
  await platform.getByRole('button', { name: 'Khôi phục shop' }).waitFor();
  expect((await request.get(`${storeUrl}/s/gom-thanh-ha`)).status()).toBe(404);
});

test('discount: check, add, edit, delete', async ({ owner }) => {
  const list = `${adminUrl}/${ids.shop}/discounts`;
  await owner.goto(`${list}/new`);
  await owner.getByLabel('Mã', { exact: true }).fill('mừng 8/3');
  await owner.getByLabel('Phần trăm giảm').fill('150');
  await owner.getByRole('button', { name: 'Thêm mã' }).click();
  await see(owner, /Dùng 3–30 ký tự/);
  await see(owner, 'Nhập số nguyên từ 1 đến 100.');
  await owner.getByLabel('Mã', { exact: true }).fill('chaohe10');
  await owner.getByLabel('Phần trăm giảm').fill('8');
  await owner.getByRole('button', { name: 'Thêm mã' }).click();
  await see(owner, 'Shop đã có mã này.');
  await owner.getByLabel('Mã', { exact: true }).fill('mung8-3');
  await owner.getByLabel('Tiền hàng tối thiểu (USD)').fill('30');
  await owner.getByLabel('Số lượt dùng').fill('100');
  await owner.getByLabel('Ngày cuối cùng').fill('2099-03-08');
  await owner.getByRole('button', { name: 'Thêm mã' }).click();
  await owner.waitForURL(list);
  await owner.getByRole('link', { name: /MUNG8-3/ }).click();
  await expect(owner.getByLabel('Ngày cuối cùng')).toHaveValue('2099-03-08');
  const saved = await db.discount.findFirst({ where: { code: 'MUNG8-3' } });
  expect(saved).toMatchObject({ kind: 'PERCENT', value: 8, minSubtotal: 3000, maxUses: 100, used: 0, active: true });
  expect(saved.expiresAt.toISOString()).toBe('2099-03-08T16:59:59.999Z');
  await owner.getByLabel('Kiểu giảm').selectOption('AMOUNT');
  await owner.getByLabel('Số tiền giảm (USD)').fill('4.25');
  await owner.getByRole('checkbox', { name: 'Đang bật' }).click();
  await owner.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await owner.waitForURL(list);
  await expect(owner.getByRole('row', { name: /MUNG8-3/ })).toContainText('Đã tắt');
  await expect(owner.getByRole('row', { name: /MUNG8-3/ })).toContainText('4,25 $');
  await owner.getByRole('button', { name: 'Thao tác với MUNG8-3' }).click();
  await owner.getByRole('menuitem', { name: 'Xóa' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click();
  await see(owner, 'Đã xóa “MUNG8-3”.');
  expect(await db.discount.count({ where: { code: 'MUNG8-3' } })).toBe(0);
});

test('request a shop, approve another, issue an API key', async ({ owner, platform }) => {
  await owner.goto(`${adminUrl}/requests`);
  await owner.locator('input[name=name]').fill('Mây Kids');
  await owner.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await see(owner, /đang chờ duyệt/);
  expect(await db.accessRequest.count({ where: { name: 'Mây Kids', status: 'PENDING' } })).toBe(1);
  await platform.goto(`${adminUrl}/platform/requests/${ids.request}`);
  await platform.getByRole('button', { name: 'Duyệt yêu cầu' }).click();
  await see(platform, 'Đã lưu quyết định.');
  expect(await db.store.count({ where: { name: 'Cà phê Đồi Thông' } })).toBe(1);
  await owner.goto(`${adminUrl}/${ids.shop}/settings/api-keys`);
  await owner.getByRole('button', { name: 'Phát hành key' }).click();
  await see(owner, 'Key bí mật, chỉ hiện một lần');
  await owner.getByRole('button', { name: /Tôi đã lưu/ }).click();
});

test('shipping an order settles its stock check', async ({ owner }) => {
  await owner.goto(`${adminUrl}/${ids.shop}/orders/${ids.reviewOrder}`);
  await owner.getByRole('button', { name: 'Đánh dấu đã gửi hàng' }).click();
  await owner.getByRole('button', { name: 'Đánh dấu đã giao' }).waitFor();
  expect((await db.order.findUnique({ where: { id: ids.reviewOrder } })).inventoryReview).toBe(false);
});

test('phone: menu, language and shop switcher', async ({ browser }) => {
  const context = await open(browser, { user: 'owner', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${adminUrl}/${ids.shop}`);
  await page.getByRole('button', { name: 'Mở menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Sản phẩm' }).click();
  await page.waitForURL(/products$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /Ngôn ngữ/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).or(page.getByRole('menuitem', { name: 'English' })).click();
  await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('combobox', { name: /Nhà Mây/ }).or(page.getByRole('dialog').getByRole('button', { name: /Nhà Mây/ })).first().click();
  await page.getByRole('option', { name: /Tiệm Gốm/ }).click();
  await page.waitForURL(new RegExp(ids.draftShop));
  await context.close();
});
