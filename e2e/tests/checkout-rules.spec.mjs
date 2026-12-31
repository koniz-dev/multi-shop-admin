// What checkout accepts and what it gives back, without filling in a card.
import { randomUUID } from 'node:crypto';

import { db, stripe } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, ids, test } from '../lib/fixtures.mjs';

const checkout = (request, items, discountCode, key = randomUUID()) => request.post(`${adminUrl}/api/${ids.shop}/checkout`, {
  headers: { 'Idempotency-Key': key }, data: { storefrontSlug: 'nha-may', locale: 'vi', items, discountCode },
});
const bag = (quantity) => [{ variantId: ids.bagLarge, quantity }];
const state = async (code) => ({
  stock: (await db.productVariant.findUnique({ where: { id: ids.bagLarge } })).stock,
  used: (await db.discount.findFirst({ where: { storeId: ids.shop, code } }))?.used,
});

test('codes that do not apply are refused and hold nothing', async ({ request }) => {
  const before = await state('GIAM20');
  for (const code of ['KHONGCO', 'TET2026', 'BANMOI', 'x', '{"$gt":""}']) {
    const response = await checkout(request, bag(1), code);
    expect([code, response.status()]).toEqual([code, 409]);
    expect(await response.text()).toContain('Discount');
  }
  const small = await checkout(request, [{ variantId: ids.mug, quantity: 1 }], 'GIAM20');
  expect(small.status()).toBe(409);
  expect(await state('GIAM20')).toEqual(before);
});

test('an expired checkout returns the items and the use of the code', async ({ request }) => {
  const before = await state('GIAM20');
  const key = randomUUID();
  const response = await checkout(request, bag(2), 'giam20', key);
  expect(response.status()).toBe(200);
  const { sessionId } = await response.json();
  expect((await (await checkout(request, bag(2), 'GIAM20', key)).json()).sessionId).toBe(sessionId);
  expect((await checkout(request, bag(2), undefined, key)).status()).toBe(409);
  expect(await state('GIAM20')).toEqual({ stock: before.stock - 2, used: before.used + 1 });
  // 298 - 20 is above the free shipping limit of 200.
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  expect(session).toMatchObject({ amount_total: 27800, amount_subtotal: 29800, locale: 'vi' });

  await stripe.checkout.sessions.expire(sessionId);
  await expect.poll(() => state('GIAM20'), { timeout: 25_000 }).toEqual(before);
});

test('the last item goes to one of five buyers', async ({ request }) => {
  const where = { id: ids.bagLarge };
  const stock = async () => (await db.productVariant.findUnique({ where })).stock;
  const before = await stock();
  await db.productVariant.update({ where, data: { stock: 1 } });
  try {
    const orders = await db.order.count({ where: { storeId: ids.shop } });
    const answers = await Promise.all([1, 2, 3, 4, 5].map(() => checkout(request, bag(1))));
    expect(answers.map((answer) => answer.status()).sort()).toEqual([200, 409, 409, 409, 409]);
    for (const answer of answers.filter((item) => !item.ok())) expect(await answer.text()).toContain('out of stock');
    expect(await stock()).toBe(0);
    // The four who were refused leave no order behind.
    expect(await db.order.count({ where: { storeId: ids.shop } })).toBe(orders + 1);

    await stripe.checkout.sessions.expire((await answers.find((answer) => answer.ok()).json()).sessionId);
    await expect.poll(stock, { timeout: 25_000 }).toBe(1);
  } finally {
    await db.productVariant.update({ where, data: { stock: before } });
  }
});

test('the last use of a code goes to one buyer', async ({ request }) => {
  const { id } = await db.discount.create({ data: { storeId: ids.shop, code: 'MOTLAN', kind: 'PERCENT', value: 5, maxUses: 1 } });
  const answers = await Promise.all([1, 2, 3].map(() => checkout(request, bag(1), 'MOTLAN')));
  const good = answers.filter((answer) => answer.ok());
  expect(good).toHaveLength(1);
  expect((await db.discount.findUnique({ where: { id } })).used).toBe(1);
  await stripe.checkout.sessions.expire((await good[0].json()).sessionId);
  await expect.poll(async () => (await state('MOTLAN')).used, { timeout: 25_000 }).toBe(0);
});

test('a full discount leaves only shipping to pay', async ({ request }) => {
  await db.discount.create({ data: { storeId: ids.shop, code: 'TANG100', kind: 'PERCENT', value: 100, maxUses: 1 } });
  const response = await checkout(request, bag(1), 'TANG100');
  expect(response.status()).toBe(200);
  const { sessionId } = await response.json();
  expect((await stripe.checkout.sessions.retrieve(sessionId)).amount_total).toBe(500);
  await stripe.checkout.sessions.expire(sessionId);
});

test('strangers cannot change discounts or shipping', async ({ request }) => {
  const data = { code: 'HACK', kind: 'PERCENT', value: 99, minSubtotal: null, maxUses: null, expiresOn: null, active: true };
  expect((await request.post(`${adminUrl}/api/${ids.shop}/discounts`, { data })).status()).toBe(403);
  expect((await request.patch(`${adminUrl}/api/${ids.shop}/discounts/${ids.discount}`, { data })).status()).toBe(403);
  expect((await request.delete(`${adminUrl}/api/${ids.shop}/discounts/${ids.discount}`)).status()).toBe(403);
  expect((await request.patch(`${adminUrl}/api/stores/${ids.shop}/shipping`, { data: { shippingFee: 0, freeShippingFrom: null } })).status()).toBe(403);
});
