import { NextResponse } from 'next/server';

import { discountCode, discountStatus, discountTerms } from '@/lib/discounts';
import type { ShippingTerms } from '@/lib/pricing';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

const objectId = /^[a-f\d]{24}$/i;

/** What a cart needs to show the right total: today's prices and stock, shipping, and one discount code. */
export async function GET(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const headers = { 'Cache-Control': 'no-store' };
  try {
    if (!await isPublicStore(storeId)) return new NextResponse('Shop not found', { status: 404, headers });
    const search = new URL(req.url).searchParams;
    const ids = (search.get('variants') ?? '').split(',').filter((id) => objectId.test(id)).slice(0, 100);
    const code = discountCode.safeParse(search.get('code') ?? '');
    const [store, variants, discount, discounts] = await Promise.all([
      prismadb.store.findUniqueOrThrow({ where: { id: storeId }, select: { shippingFee: true, freeShippingFrom: true } }),
      ids.length ? prismadb.productVariant.findMany({
        where: { id: { in: ids }, product: { storeId, category: { storeId } }, color: { storeId }, size: { storeId } },
        select: { id: true, price: true, stock: true, status: true, product: { select: { status: true } } },
      }) : [],
      code.success ? prismadb.discount.findUnique({ where: { storeId_code: { storeId, code: code.data } } }) : null,
      prismadb.discount.count({ where: { storeId, active: true } }),
    ]);
    const shipping: ShippingTerms = { fee: store.shippingFee ?? 0, freeFrom: store.freeShippingFrom };
    return NextResponse.json({
      variants: Object.fromEntries(variants.map(({ id, price, stock, status, product }) => [
        id, { price, stock, active: status === 'active' && product.status === 'active' },
      ])),
      shipping,
      acceptsCodes: discounts > 0,
      discount: discount && discountStatus(discount) === 'active' ? discountTerms(discount) : null,
    }, { headers });
  } catch (error) {
    console.error('[CHECKOUT_QUOTE]', error);
    return new NextResponse('Internal error', { status: 500, headers });
  }
}
