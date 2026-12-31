// Fills the throwaway database with a believable shop: a year of orders, requests, discounts and a second shop.
import { execFileSync } from 'node:child_process';

import { categories, colors, homeBanner, products, shoeGuide } from './catalog.mjs';
import { db } from './db.mjs';
import { adminDir, databaseUrl, storeUrl } from './env.mjs';

const day = 864e5;
const daysAgo = (days) => new Date(Date.now() - days * day);

export async function seed({ owner, platform, demo }) {
  await db.$runCommandRaw({ dropDatabase: 1 });
  const env = { ...process.env, DATABASE_URL: databaseUrl };
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate'], { cwd: adminDir, env, stdio: 'pipe' });

  const workspace = await db.workspace.create({ data: { name: 'Công ty Nhà Mây', members: { create: [{ userId: owner, role: 'OWNER' }, { userId: demo, role: 'DEMO' }] } } });
  const newShop = (name, data) => db.store.create({ data: { name, userId: owner, workspaceId: workspace.id, ...data } });
  const shop = await newShop('Nhà Mây', { status: 'PUBLISHED', shippingFee: 500, freeShippingFrom: 20000 });
  const draftShop = await newShop('Tiệm Gốm Thanh Hà', { status: 'DRAFT' });

  const storeId = shop.id;
  const home = await db.billboard.create({ data: { storeId, ...homeBanner } });
  const categoryIds = {};
  for (const [key, { name, banner }] of Object.entries(categories)) {
    const { id } = await db.billboard.create({ data: { storeId, ...banner } });
    categoryIds[key] = (await db.category.create({ data: { storeId, name, billboardId: id } })).id;
  }
  const colorIds = {};
  for (const [name, value] of Object.entries(colors)) colorIds[name] = (await db.color.create({ data: { storeId, name, value } })).id;
  const sizeIds = {};
  const variants = [];
  for (const product of products) {
    const { id } = await db.product.create({
      data: { storeId, categoryId: categoryIds[product.category], name: product.name, description: product.description, isFeatured: !!product.featured },
    });
    for (const [color, size, price, stock, photos] of product.variants) {
      sizeIds[size] ??= (await db.size.create({ data: { storeId, label: size, guideImageUrl: /^\d+$/.test(size) ? shoeGuide : null } })).id;
      variants.push(await db.productVariant.create({
        data: {
          productId: id, colorId: colorIds[color], sizeId: sizeIds[size], price, stock, sku: `NM-${100 + variants.length}`,
          images: { create: photos.map((url) => ({ url })) },
        },
        include: { product: true },
      }));
    }
  }
  await db.product.create({ data: { storeId, categoryId: categoryIds.bags, name: 'Ví da gấp ba', description: 'Mẫu đang chờ ảnh chụp.', status: 'draft' } });
  await db.storefrontConfig.create({ data: { storeId, slug: 'nha-may', billboardId: home.id } });
  await db.discount.createMany({ data: [
    { storeId, code: 'CHAOHE10', kind: 'PERCENT', value: 10 },
    { storeId, code: 'GIAM20', kind: 'AMOUNT', value: 2000, minSubtotal: 10000, maxUses: 200, used: 38, expiresAt: new Date(Date.now() + 40 * day) },
    { storeId, code: 'TET2026', kind: 'PERCENT', value: 15, used: 64, expiresAt: daysAgo(300) },
    { storeId, code: 'BANMOI', kind: 'AMOUNT', value: 500, maxUses: 50, used: 50 },
  ] });

  const people = [
    ['Nguyễn Thu Hà', '7 Hàng Bông, Hoàn Kiếm, Hà Nội'], ['Trần Quốc Bảo', '48 Trần Phú, Hải Châu, Đà Nẵng'],
    ['Lê Minh Châu', '12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh'], ['Phạm Hoàng Long', '31 Lê Lợi, TP. Huế'],
  ];
  let count = 0;
  async function order(days, items, state) {
    const n = ++count;
    const paid = state === 'paid' || state === 'review' || state === 'refunded';
    const [customerName, address] = people[n % people.length];
    const sent = paid && state !== 'review' && days >= 5;
    const createdAt = daysAgo(days);
    const cents = items.map(([variant]) => Math.round(variant.price * 100));
    return db.order.create({ data: {
      storeId, createdAt, locale: 'vi', isPaid: paid,
      ...(state === 'review' ? { inventoryReview: true } : {}),
      ...(paid ? { customerName, address, customerEmail: `khach${n}@example.com`, phone: `+1 201 555 01${10 + (n % 90)}` } : {}),
      ...(sent ? {
        fulfillment: days < 9 ? 'SHIPPED' : 'DELIVERED', carrier: 'GHN', trackingCode: `GHN${840000 + n * 37}`,
        shippedAt: daysAgo(days - 1), deliveredAt: days < 9 ? null : daysAgo(days - 4),
      } : {}),
      ...(state === 'refunded' ? { refundState: 'REFUNDED', refundAttempt: 1, refundedAt: daysAgo(days - 6) } : {}),
      orderItems: { create: items.map(([variant, quantity], i) => ({ variantId: variant.id, quantity, unitAmount: cents[i], productName: variant.product.name })) },
      checkout: { create: {
        storeId, requestKey: `seed${n}`, fingerprint: 'seed', returnCart: `${storeUrl}/s/nha-may/cart`,
        amount: items.reduce((sum, [, quantity], i) => sum + quantity * cents[i], 0),
        state: paid ? 'PAID' : state === 'closed' ? 'RELEASED' : 'RESERVED',
        // The pending order must stay pending, so it has no session that Stripe could be asked about.
        ...(state === 'pending' ? {} : { stripeSessionId: `cs_test_mau${n}` }),
        expiresAt: new Date(+createdAt + 21e5), reconcileAt: state === 'pending' ? new Date(Date.now() + day) : new Date(+createdAt + 21e5),
      } },
    } });
  }
  const perMonth = [2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6];
  for (const [month, orders] of perMonth.entries()) {
    for (let i = 0; i < orders; i++) {
      const pick = (n) => variants[n % variants.length];
      const items = [[pick(month * 3 + i * 5), 1 + (i % 2)], ...(i % 3 ? [] : [[pick(month + i + 7), 1]])];
      await order((11 - month) * 30 + i * 2 + 3, items, i % 6 === 5 ? 'closed' : month === 8 && i === 1 ? 'refunded' : 'paid');
    }
  }
  const review = await order(0.4, [[variants[0], 1]], 'review');
  await order(0.01, [[variants[5], 2], [variants[9], 1]], 'pending');

  const request = (data) => db.accessRequest.create({ data });
  const applicant = { applicantId: owner, applicantEmail: 'ha.nguyen@example.com', kind: 'SHOP' };
  await request({
    ...applicant, submissionKey: '1', status: 'APPROVED', name: 'Nhà Mây', workspaceName: 'Công ty Nhà Mây', createdStoreId: storeId, createdWorkspaceId: workspace.id, createdAt: daysAgo(350),
    decision: { create: { reviewerId: platform, status: 'APPROVED' } },
    emails: { create: [{ kind: 'NEW_REQUEST', status: 'SENT', attempts: 1 }, { kind: 'DECISION', status: 'SENT', attempts: 1 }] },
  });
  await request({
    ...applicant, submissionKey: '2', status: 'REJECTED', name: 'Tiệm Đồ Da', createdAt: daysAgo(23),
    decision: { create: { reviewerId: platform, status: 'REJECTED', reason: 'Tên trùng với một shop đang hoạt động. Hãy gửi lại với tên khác.' } },
  });
  const pending = await request({
    submissionKey: '3', applicantId: 'user_sample_minh', applicantEmail: 'minh.tran@example.com', kind: 'SHOP', name: 'Cà phê Đồi Thông', workspaceName: 'Đồi Thông Coffee',
    emails: { create: [{ kind: 'NEW_REQUEST', status: 'FAILED', attempts: 2, lastError: 'send' }] },
  });
  await request({ submissionKey: '4', applicantId: 'user_sample_ha', applicantEmail: 'an.le@example.com', kind: 'WORKSPACE', name: 'An Handmade' });
  await db.apiGrant.create({ data: {
    storeId, label: 'Phần mềm quản lý kho', scopes: ['CATALOG_READ'], expiresAt: new Date(Date.now() + 80 * day), events: { create: { actorId: platform, event: 'GRANTED' } },
  } });

  // A big shop, only for lists that need more than one page.
  const bigShop = await newShop('Kho Áo Sông Thu', { status: 'PUBLISHED' });
  const big = { storeId: bigShop.id };
  const bigBanner = await db.billboard.create({ data: { ...big, label: 'Áo cho cả tuần', imageUrl: homeBanner.imageUrl } });
  const shirts = await db.category.create({ data: { ...big, name: 'Áo thun', billboardId: bigBanner.id } });
  const black = await db.color.create({ data: { ...big, name: 'Đen', value: '#1b1b1b' } });
  const white = await db.color.create({ data: { ...big, name: 'Trắng', value: '#f4f4f2' } });
  const medium = await db.size.create({ data: { ...big, label: 'M' } });
  await db.storefrontConfig.create({ data: { ...big, slug: 'kho-ao', billboardId: bigBanner.id } });
  for (let n = 1; n <= 60; n++) {
    await db.product.create({ data: {
      ...big, categoryId: shirts.id, name: `Áo thun cổ tròn mẫu ${n}`, createdAt: daysAgo(n),
      variants: { create: { colorId: n % 2 ? black.id : white.id, sizeId: medium.id, price: 10 + n, sku: `KA-${n}`, stock: n % 10 === 0 ? 0 : 5 } },
    } });
  }

  // Records above were written without search text, the way old ones were. This is the script that fixes them.
  execFileSync(process.execPath, ['scripts/backfill-search.mjs', '--apply'], { cwd: adminDir, env, stdio: 'pipe' });

  return {
    shop: storeId, draftShop: draftShop.id, bigShop: bigShop.id, bigCategory: shirts.id,
    product: variants[0].productId, bag: variants[0].id, bagLarge: variants[1].id, watch: variants[3].id, mug: variants[12].id, chair: variants[10].id,
    mugProduct: variants[12].productId, watchProduct: variants[3].productId, chairProduct: variants[10].productId,
    reviewOrder: review.id, request: pending.id, category: categoryIds.bags, banner: home.id, color: colorIds['Nâu da bò'], size: sizeIds['38'],
    discount: (await db.discount.findFirst({ where: { code: 'GIAM20' } })).id,
  };
}
