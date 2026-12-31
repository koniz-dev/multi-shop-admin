// Adds the English sample shop, Rattan House, with a year of orders. Stops if its address is already taken.
// Usage: node --env-file=.env scripts/demo/seed.mjs --storefront=https://… [--apply]
// Then run scripts/backfill-search.mjs --apply, so the shop and its orders can be searched.
import { PrismaClient } from '@prisma/client';

import { shop } from './catalog.en.mjs';
import { createShop } from './shop.mjs';

const { slug } = shop;
const storefrontUrl = process.argv.find((value) => value.startsWith('--storefront='))?.slice(13);
const ownerId = process.env.PLATFORM_ADMIN_USER_IDS?.split(',')[0].trim();
if (!ownerId || !storefrontUrl || !URL.canParse(storefrontUrl)) {
  console.error('Set PLATFORM_ADMIN_USER_IDS and pass --storefront=https://…');
  process.exit(1);
}
const db = new PrismaClient();
try {
  const count = async () => ({ shops: await db.store.count(), products: await db.product.count(), orders: await db.order.count() });
  console.log(`Database "${new URL(process.env.DATABASE_URL).pathname.slice(1)}" has`, await count());
  if (await db.storefrontConfig.findFirst({ where: { slug } })) {
    console.error(`The address ${slug} is already in use. Nothing was changed.`);
    process.exitCode = 1;
  } else if (!process.argv.includes('--apply')) {
    console.log('Nothing was changed. Add --apply to create the shop for the first platform admin.');
  } else {
    await createShop(db, { ownerId, storefrontUrl: new URL(storefrontUrl).origin, lang: 'en' });
    console.log('Created. It now has', await count());
  }
} finally {
  await db.$disconnect();
}
