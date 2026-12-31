// Real sandbox payments: buying, delivering and refunding. Both need internet access and a logged-in Stripe CLI.
import { db, stripe } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, ids, open, test } from '../lib/fixtures.mjs';
import { payWithTestCard } from '../lib/stripe-page.mjs';

test.describe.configure({ mode: 'parallel', timeout: 120_000 });

const shopUrl = `${storeUrl}/s/nha-may`;
const stockOf = async (id) => (await db.productVariant.findUnique({ where: { id } })).stock;

async function putInCart(page, product, variant, quantity, button) {
  await page.goto(`${shopUrl}/product/${product}?variant=${variant}`);
  for (let n = 1; n < quantity; n++) await page.getByRole('button', { name: /Tăng số lượng|Increase quantity/ }).click();
  await page.getByRole('button', { name: button }).first().click();
  await page.goto(`${shopUrl}/cart`);
}

test('buy with a discount, then the shop delivers', async ({ buyer, owner }) => {
  const before = await stockOf(ids.mug);
  await putInCart(buyer, ids.mugProduct, ids.mug, 10, 'Thêm vào giỏ');
  const summary = buyer.getByRole('region', { name: 'Tóm tắt đơn hàng' });
  await expect(summary).toContainText('Mua thêm 55,00 $ để được miễn phí vận chuyển');
  await summary.getByLabel('Mã giảm giá').fill('khongco');
  await summary.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(summary.getByRole('alert')).toContainText('Mã không đúng');
  await summary.getByLabel('Mã giảm giá').fill('chaohe10');
  await summary.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(summary).toContainText('-14,50 $');
  await expect(summary).toContainText('135,50 $');

  await buyer.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  const pay = await payWithTestCard(buyer, 'thu.ha@example.com');
  expect(await stockOf(ids.mug)).toBe(before - 10);
  await expect(buyer.locator('body')).toContainText('135,50');
  await pay();
  await buyer.waitForURL(/localhost:3202/, { timeout: 45_000 });
  await buyer.getByRole('link', { name: 'Theo dõi đơn hàng' }).click({ timeout: 25_000 });
  await expect(buyer.getByRole('heading', { level: 1 })).toContainText('#');
  await expect(buyer.locator('main')).toContainText('Giảm giá (CHAOHE10)');
  await expect(buyer.locator('main')).toContainText('135,50 $');

  const id = buyer.url().match(/orders\/(\w+)/)[1];
  let order = await db.order.findUnique({ where: { id }, include: { email: true, checkout: true } });
  expect(order).toMatchObject({ isPaid: true, locale: 'vi', customerName: 'Nguyễn Thu Hà', customerEmail: 'thu.ha@example.com' });
  expect(order.checkout).toMatchObject({ state: 'PAID', amount: 13550, shippingAmount: 500, discountAmount: 1450, discountCode: 'CHAOHE10' });
  expect(order.searchText).toContain('nguyen thu ha');
  expect(order.email).toMatchObject({ status: 'FAILED', lastError: 'config' });
  expect(await stockOf(ids.mug)).toBe(before - 10);

  const wrongKey = await buyer.request.get(buyer.url().replace(/key=.{4}/, 'key=AAAA'));
  expect(await wrongKey.text()).not.toContain('Trần Phú');
  const stranger = await buyer.request.patch(`${adminUrl}/api/${ids.shop}/orders/${id}`, { data: { fulfillment: 'SHIPPED', carrier: '', trackingCode: '' } });
  expect(stranger.status()).toBe(403);

  await owner.goto(`${adminUrl}/${ids.shop}/orders/${id}`);
  await owner.getByLabel(/Đơn vị vận chuyển/).fill('GHN');
  await owner.getByLabel(/Mã vận đơn/).fill('GHN840917');
  await owner.getByRole('button', { name: 'Đánh dấu đã gửi hàng' }).click();
  await owner.getByRole('button', { name: 'Đánh dấu đã giao' }).waitFor();
  await buyer.reload();
  await expect(buyer.getByText('GHN840917')).toBeVisible();
  await owner.getByRole('button', { name: 'Đánh dấu đã giao' }).click();
  await owner.getByRole('button', { name: 'Quay lại đang giao' }).waitFor();
  order = await db.order.findUnique({ where: { id } });
  expect(order).toMatchObject({ fulfillment: 'DELIVERED', trackingCode: 'GHN840917' });
  expect(order.searchText).toContain('ghn840917');
});

test('buy in English, then the shop refunds', async ({ browser, owner }) => {
  const context = await open(browser, { lang: 'en' });
  const buyer = await context.newPage();
  const before = await stockOf(ids.chair);
  await putInCart(buyer, ids.chairProduct, ids.chair, 1, 'Add to cart');
  const summary = buyer.getByRole('region', { name: 'Order summary' });
  await summary.getByLabel('Discount code').fill('GIAM20');
  await summary.getByRole('button', { name: 'Apply' }).click();
  await expect(summary).toContainText('$103.00');
  await buyer.getByRole('button', { name: /^Check ?out$/i }).click();
  await (await payWithTestCard(buyer, 'thu.ha@example.com'))();
  await buyer.waitForURL(/localhost:3202/, { timeout: 45_000 });
  await buyer.getByRole('link', { name: 'Track your order' }).click({ timeout: 25_000 });
  await expect(buyer.getByRole('heading', { level: 1 })).toContainText('#');
  const id = buyer.url().match(/orders\/(\w+)/)[1];
  expect(await stockOf(ids.chair)).toBe(before - 1);

  const anonymous = await buyer.request.post(`${adminUrl}/api/${ids.shop}/orders/${id}/refund`, { data: { restock: true } });
  expect(anonymous.status()).toBe(403);
  await owner.goto(`${adminUrl}/${ids.shop}/orders/${id}`);
  await owner.getByRole('button', { name: 'Hoàn tiền' }).click();
  const dialog = owner.getByRole('dialog');
  await expect(dialog.getByRole('checkbox', { name: 'Trả hàng về kho' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Hoàn 103,00 $' }).click();
  await expect(owner.getByText('Đã hoàn toàn bộ tiền cho khách.')).toBeVisible({ timeout: 25_000 });
  await expect(owner.getByRole('button', { name: 'Đánh dấu đã gửi hàng' })).toHaveCount(0);

  const order = await db.order.findUnique({ where: { id }, include: { checkout: true } });
  expect(order.refundState).toBe('REFUNDED');
  const session = await stripe.checkout.sessions.retrieve(order.checkout.stripeSessionId);
  const refunds = await stripe.refunds.list({ payment_intent: session.payment_intent });
  expect(refunds.data.map(({ amount, status }) => [amount, status])).toEqual([[10300, 'succeeded']]);
  // Stripe reports the same refund by webhook too. The items must come back only once.
  await owner.waitForTimeout(4_000);
  expect(await stockOf(ids.chair)).toBe(before);

  const again = await owner.request.post(`${adminUrl}/api/${ids.shop}/orders/${id}/refund`, { data: { restock: true } });
  expect(again.status()).toBe(409);
  const ship = await owner.request.patch(`${adminUrl}/api/${ids.shop}/orders/${id}`, { data: { fulfillment: 'SHIPPED', carrier: '', trackingCode: '' } });
  expect(ship.status()).toBe(409);
  await buyer.reload();
  await expect(buyer.getByRole('heading', { name: 'Refunded' })).toBeVisible();
  await context.close();
});
