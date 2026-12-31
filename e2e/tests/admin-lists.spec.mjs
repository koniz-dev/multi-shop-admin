// Lists that the server searches, filters, sorts and pages.
import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, ids, test } from '../lib/fixtures.mjs';

const rows = (page) => page.locator('tbody tr');
const orders = () => `${adminUrl}/${ids.shop}/orders`;

/** The same rules as orderStage in lib/order-state.ts, applied one order at a time. */
function stage(order) {
  if (order.refundState === 'REFUNDED') return 'refunded';
  if (order.inventoryReview) return 'review';
  if (!order.isPaid) return order.checkout?.state === 'RELEASED' ? 'closed' : 'pending';
  return { SHIPPED: 'shipped', DELIVERED: 'delivered' }[order.fulfillment] ?? 'preparing';
}

test('order counts match every order', async ({ owner }) => {
  // Other tests add orders, so compare with the same moment and allow a second look.
  const labels = {
    review: 'Cần kiểm kho', preparing: 'Chờ gửi hàng', shipped: 'Đang giao', delivered: 'Đã giao', pending: 'Chờ thanh toán', closed: 'Đã đóng', refunded: 'Đã hoàn tiền',
  };
  await expect(async () => {
    await owner.goto(orders());
    const all = await db.order.findMany({ where: { storeId: ids.shop }, include: { checkout: true } });
    const expected = {};
    for (const order of all) expected[stage(order)] = (expected[stage(order)] ?? 0) + 1;
    const filter = owner.getByRole('group', { name: 'Trạng thái' });
    const seen = {};
    for (const [key, label] of Object.entries(labels)) {
      const count = Number((await filter.getByRole('button', { name: new RegExp(`^${label}`) }).innerText()).match(/\d+$/)[0]);
      if (count) seen[key] = count;
    }
    expect(seen).toEqual(expected);
  }).toPass({ timeout: 40_000 });
});

test('orders: pages, search without accents, filter, sort', async ({ owner }) => {
  await owner.goto(orders());
  await expect(rows(owner)).toHaveCount(20);
  const first = await rows(owner).first().innerText();
  await owner.getByRole('button', { name: 'Sau', exact: true }).click();
  await owner.waitForURL(/page=2/);
  await expect(rows(owner).first()).not.toHaveText(first);

  await owner.getByRole('searchbox').fill('tran quoc bao da nang');
  await owner.waitForURL((url) => url.searchParams.get('q') === 'tran quoc bao da nang' && !url.searchParams.has('page'));
  await expect(rows(owner).first()).toContainText('Trần Quốc Bảo');
  for (const text of await rows(owner).allInnerTexts()) expect(text).toContain('Trần Quốc Bảo');
  await owner.getByRole('searchbox').fill('khach10@example.com');
  await expect(rows(owner)).toHaveCount(1);
  await owner.getByRole('searchbox').fill('(.*)');
  await expect(owner.getByText('Không có kết quả phù hợp')).toBeVisible();
  await owner.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(rows(owner)).toHaveCount(20);

  await owner.getByRole('button', { name: /^Đã hoàn tiền/ }).click();
  await owner.waitForURL(/status=refunded/);
  await expect(rows(owner).first()).toContainText('Đã hoàn tiền');
  await owner.getByRole('button', { name: /^Tất cả/ }).click();
  await owner.getByRole('button', { name: 'Tổng tiền' }).click();
  await owner.waitForURL(/sort=total/);
  await expect(async () => {
    const totals = await owner.locator('tbody tr td:nth-child(5)').allInnerTexts();
    const values = totals.map((text) => Number(text.replace(/[^\d,]/g, '').replace(',', '.')));
    const direction = new URL(owner.url()).searchParams.get('sort').endsWith('asc') ? 1 : -1;
    expect(values).toEqual([...values].sort((a, b) => (a - b) * direction));
  }).toPass();
  await owner.goto(`${orders()}?page=999`);
  await expect(rows(owner).first()).toBeVisible();
});

test('products: 60 of them, by name and by category', async ({ owner }) => {
  await owner.goto(`${adminUrl}/${ids.bigShop}/products`);
  await expect(rows(owner)).toHaveCount(20);
  await expect(owner.getByText('1–20 trong 60')).toBeVisible();
  await owner.goto(`${adminUrl}/${ids.bigShop}/products?page=3`);
  await expect(owner.getByText('41–60 trong 60')).toBeVisible();
  await owner.getByRole('searchbox').fill('mau 60');
  await expect(rows(owner)).toHaveCount(1);
  await owner.goto(`${adminUrl}/${ids.shop}/products?q=do+nha`);
  await expect(rows(owner).first()).toContainText('Đồ nhà');
  await owner.goto(`${adminUrl}/${ids.shop}/products?status=draft`);
  await expect(rows(owner)).toHaveCount(1);
  await expect(rows(owner)).toContainText('Ví da gấp ba');
});

test('overview leads to the orders that wait', async ({ owner }) => {
  await owner.goto(`${adminUrl}/${ids.shop}`);
  await owner.getByText(/đơn đang chờ gửi hàng/).click();
  await owner.waitForURL(/status=preparing/);
  await expect(rows(owner).first()).toContainText('Chờ gửi hàng');
});
