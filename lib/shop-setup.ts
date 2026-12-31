import 'server-only';

import prismadb from '@/lib/prismadb';

export type SetupStep = 'billboard' | 'category' | 'options' | 'product' | 'featured' | 'publish';

/** What a shop still needs before visitors can buy from it. */
export async function getShopSetup(storeId: string, published: boolean) {
  const sellable = {
    storeId,
    status: 'active' as const,
    variants: { some: { status: 'active' as const, stock: { gt: 0 } } },
  };
  const [billboard, category, size, color, product, featured] = await Promise.all([
    prismadb.billboard.count({ where: { storeId } }),
    prismadb.category.count({ where: { storeId } }),
    prismadb.size.count({ where: { storeId } }),
    prismadb.color.count({ where: { storeId } }),
    prismadb.product.count({ where: sellable }),
    prismadb.product.count({ where: { ...sellable, isFeatured: true } }),
  ]);
  const base = `/${storeId}`;
  const steps: { id: SetupStep; done: boolean; href: string }[] = [
    { id: 'billboard', done: billboard > 0, href: `${base}/billboards/new` },
    { id: 'category', done: category > 0, href: `${base}/categories/new` },
    { id: 'options', done: size > 0 && color > 0, href: size > 0 ? `${base}/colors/new` : `${base}/sizes/new` },
    { id: 'product', done: product > 0, href: `${base}/products` },
    { id: 'featured', done: featured > 0, href: `${base}/products` },
    { id: 'publish', done: published, href: `${base}/settings/storefront` },
  ];
  return steps;
}
