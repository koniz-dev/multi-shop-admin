// Creates a sample shop with a year of orders. Used by the UAT screenshots, the README pictures and scripts/demo/seed.mjs.
import { randomBytes } from 'node:crypto';

import * as english from './catalog.en.mjs';
import * as vietnamese from './catalog.mjs';

const day = 864e5;
const ago = (days, hour, minute = 0) => {
  const date = new Date(Date.now() - days * day);
  // Vietnam is seven hours ahead of UTC.
  if (hour !== undefined) date.setUTCHours(hour - 7, minute, 0, 0);
  return date;
};
/** The same numbers on every run. */
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Oldest first: busy before Tết, quiet in spring, then growing until December.
const ordersPerMonth = [19, 13, 9, 11, 13, 14, 16, 18, 20, 23, 28, 34];

export async function createShop(db, { ownerId, storefrontUrl, lang = 'vi' }) {
  const { buyers, categories, colors, discounts, draftProduct, homeBanner, photos, products, shop } = lang === 'en' ? english : vietnamese;
  const { slug, welcomeCode, summerCode } = shop;
  const random = dice(2026);
  const workspace = await db.workspace.create({
    data: { name: shop.workspace, createdAt: ago(372), members: { create: { userId: ownerId, role: 'OWNER' } } },
  });
  const { id: storeId } = await db.store.create({ data: {
    name: shop.name, userId: ownerId, workspaceId: workspace.id, status: 'PUBLISHED', shippingFee: 500, freeShippingFrom: 15000, createdAt: ago(372),
  } });
  const home = await db.billboard.create({ data: { storeId, ...homeBanner, createdAt: ago(371) } });
  await db.storefrontConfig.create({ data: { storeId, slug, billboardId: home.id } });

  const categoryIds = {};
  let n = 0;
  for (const [key, { name, label, imageUrl }] of Object.entries(categories)) {
    const banner = await db.billboard.create({ data: { storeId, label, imageUrl, createdAt: ago(370 - n) } });
    categoryIds[key] = (await db.category.create({ data: { storeId, name, billboardId: banner.id, createdAt: ago(370 - n++) } })).id;
  }
  const colorIds = {};
  for (const [name, value] of Object.entries(colors)) colorIds[name] = (await db.color.create({ data: { storeId, name, value, createdAt: ago(369) } })).id;
  const sizeIds = {};
  const variants = [];
  const byKey = {};
  for (const [index, product] of [...products].reverse().entries()) {
    const createdAt = ago(366 - index);
    const { id } = await db.product.create({ data: {
      storeId, categoryId: categoryIds[product.category], name: product.name, description: product.description, isFeatured: !!product.featured, createdAt,
    } });
    byKey[product.key] = { id, variants: [] };
    for (const [color, size, price, stock] of product.variants) {
      sizeIds[size] ??= (await db.size.create({ data: { storeId, label: size, createdAt: ago(369) } })).id;
      const variant = await db.productVariant.create({ data: {
        productId: id, colorId: colorIds[color], sizeId: sizeIds[size], price, stock, sku: `${shop.sku}-${String(1001 + variants.length)}`, createdAt,
        images: { create: product.photos.map((name) => ({ url: photos[name] })) },
      } });
      byKey[product.key].variants.push(variant.id);
      variants.push({ ...variant, name: product.name, weight: product.weight / product.variants.length });
    }
  }
  const { category, ...draft } = draftProduct;
  await db.product.create({ data: { storeId, categoryId: categoryIds[category], ...draft, status: 'draft', createdAt: ago(4) } });

  const wheel = variants.flatMap((variant) => Array(Math.max(1, Math.round(variant.weight * 2))).fill(variant));
  const uses = {};
  const discountIds = {};
  for (const { days, ...discount } of discounts) {
    discountIds[discount.code] = (await db.discount.create({ data: { storeId, ...discount, expiresAt: days ? ago(-days, 23, 59) : null, createdAt: ago(200) } })).id;
  }

  async function order({ days, state = 'paid', lines, buyer, hour }) {
    const createdAt = ago(days, hour ?? 8 + Math.floor(random() * 14), Math.floor(random() * 60));
    if (createdAt > new Date()) createdAt.setTime(Date.now() - 40 * 60_000);
    const cents = ({ price }) => Math.round(price * 100);
    const goods = lines.reduce((sum, [variant, quantity]) => sum + quantity * cents(variant), 0);
    const code = state === 'paid' && random() < 0.16 ? (days > 122 && days < 210 ? summerCode : welcomeCode) : null;
    const discountAmount = code ? Math.round(goods * (code === summerCode ? 0.15 : 0.1)) : 0;
    const shippingAmount = goods - discountAmount >= 15000 ? 0 : 500;
    const paid = !['pending', 'closed'].includes(state);
    if (code) uses[code] = (uses[code] ?? 0) + 1;
    // Shops need about a day to pack, and delivery takes two to four days.
    const sent = paid && state === 'paid' && days >= 2;
    const arrived = sent && days >= 6;
    const later = (extra) => new Date(+createdAt + extra * day);
    const [carrier, prefix] = shop.carriers[random() < 0.6 ? 0 : 1];
    return db.order.create({ data: {
      storeId, createdAt, locale: shop.locale, isPaid: paid,
      ...(state === 'review' ? { inventoryReview: true } : {}),
      ...(paid ? { customerName: buyer.name, customerEmail: buyer.email, phone: buyer.phone, address: buyer.address, trackingToken: randomBytes(24).toString('base64url') } : {}),
      ...(sent ? {
        fulfillment: arrived ? 'DELIVERED' : 'SHIPPED', carrier, trackingCode: `${prefix}${Math.floor(1e8 + random() * 9e8)}`,
        shippedAt: later(0.9), deliveredAt: arrived ? later(3 + random()) : null,
      } : {}),
      ...(state === 'refunded' ? { refundState: 'REFUNDED', refundAttempt: 1, refundRestock: true, refundedAt: later(1.2), restockedAt: later(1.2) } : {}),
      ...(paid ? { email: { create: { status: 'SENT', attempts: 1, sentAt: new Date(+createdAt + 9_000) } } } : {}),
      orderItems: { create: lines.map(([variant, quantity]) => ({ variantId: variant.id, quantity, unitAmount: cents(variant), productName: variant.name })) },
      checkout: { create: {
        storeId, requestKey: `demo:${storeId}:${randomBytes(8).toString('hex')}`, fingerprint: 'demo', returnCart: `${storefrontUrl}/s/${slug}/cart`,
        amount: goods - discountAmount + shippingAmount, shippingAmount, discountAmount, discountCode: code, discountId: code && discountIds[code],
        state: paid ? 'PAID' : state === 'closed' ? 'RELEASED' : 'RESERVED', createdAt,
        expiresAt: new Date(+createdAt + 35 * 60_000), reconcileAt: new Date(+createdAt + (state === 'pending' ? day : 35 * 60_000)),
      } },
    } });
  }
  const basket = () => {
    const lines = new Map();
    for (let i = random() < 0.62 ? 1 : random() < 0.8 ? 2 : 3; i > 0; i--) {
      const variant = wheel[Math.floor(random() * wheel.length)];
      if (!lines.has(variant)) lines.set(variant, variant.price < 40 && random() < 0.4 ? 2 : 1);
    }
    return [...lines];
  };
  const today = new Date(Date.now() + 7 * 36e5);
  const jobs = [];
  for (const [index, count] of ordersPerMonth.entries()) {
    const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + index, 1);
    const end = Math.min(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 10 + index, 1), +today - 1.2 * day);
    if (end <= start) continue;
    for (let i = 0; i < count; i++) {
      const days = Math.floor((+today - (start + ((i + random()) / count) * (end - start))) / day);
      const roll = random();
      jobs.push({ days, state: days > 8 && roll < 0.06 ? 'closed' : days > 8 && roll < 0.08 ? 'refunded' : 'paid' });
    }
  }
  for (const job of jobs) await order({ ...job, lines: basket(), buyer: buyers[Math.floor(random() ** 1.3 * buyers.length)] });

  const pick = (key, at = 0) => variants.find(({ id }) => id === byKey[key].variants[at]);
  // This morning's orders wait to be packed. One was paid after its stock had been given back.
  await order({ days: 1, hour: 20, lines: [[pick('woodLamp'), 1], [pick('candle'), 2]], buyer: buyers[4] });
  await order({ days: 1, hour: 21, lines: [[pick('mug'), 4]], buyer: buyers[9] });
  const review = await order({ days: 1, hour: 16, state: 'review', lines: [[pick('briefcase', 1), 1]], buyer: buyers[1] });
  for (const [code, used] of Object.entries(uses)) await db.discount.update({ where: { id: discountIds[code] }, data: { used } });

  return { shop: storeId, workspace: workspace.id, products: byKey, categories: categoryIds, reviewOrder: review.id };
}
