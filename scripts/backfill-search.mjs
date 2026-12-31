// Fills Product.searchText and Order.searchText for records made before search ran on the server.
// Safe to run again. Usage: node --env-file=.env scripts/backfill-search.mjs [--apply]
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const apply = process.argv.includes('--apply');

// Same rules as lib/search.ts.
const normalize = (value) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

let products = 0;
let orders = 0;
for (const product of await db.product.findMany({ select: { id: true, name: true, searchText: true } })) {
  const searchText = normalize(product.name);
  if (searchText === product.searchText) continue;
  products++;
  if (apply) await db.product.update({ where: { id: product.id }, data: { searchText } });
}

let cursor;
for (;;) {
  const page = await db.order.findMany({
    take: 200, orderBy: { id: 'asc' }, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { orderItems: { include: { variant: { select: { product: { select: { name: true } } } } } } },
  });
  if (!page.length) break;
  cursor = page.at(-1).id;
  for (const order of page) {
    const searchText = normalize([
      order.id, ...order.orderItems.map((item) => item.productName ?? item.variant.product.name),
      order.customerName, order.customerEmail, order.phone, order.address, order.trackingCode,
    ].filter(Boolean).join(' '));
    if (searchText === order.searchText) continue;
    orders++;
    if (apply) await db.order.update({ where: { id: order.id }, data: { searchText } });
  }
}
console.log(`${apply ? 'Updated' : 'Would update'} ${products} products and ${orders} orders.${apply ? '' : ' Add --apply to write.'}`);
await db.$disconnect();
