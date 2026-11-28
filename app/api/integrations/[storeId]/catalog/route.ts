import { NextResponse } from 'next/server';

import { hasApiScope } from '@/lib/api-credentials';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const storeId = (await params).storeId.toLowerCase();
  if (!await hasApiScope(req, storeId, 'CATALOG_READ')) return new NextResponse('Forbidden', { status: 403, headers });
  if (!await isPublicStore(storeId)) return new NextResponse('Shop not found', { status: 404, headers });

  const query = new URL(req.url).searchParams;
  const after = query.get('after');
  if (after && !/^[a-f\d]{24}$/i.test(after)) return new NextResponse('Invalid cursor', { status: 400, headers });
  const products = await prismadb.product.findMany({
    where: { storeId, status: 'active', category: { storeId }, ...(after ? { id: { gt: after } } : {}) },
    orderBy: { id: 'asc' },
    take: 51,
    select: {
      id: true, name: true, description: true, isFeatured: true,
      category: { select: { id: true, name: true } },
      variants: {
        where: { status: 'active', color: { storeId }, size: { storeId } },
        select: { id: true, price: true, stock: true, color: { select: { name: true, value: true } },
          size: { select: { label: true } }, images: { select: { url: true } } },
      },
    },
  });
  return NextResponse.json({
    products: products.slice(0, 50),
    nextCursor: products.length > 50 ? products[49].id : null,
  }, { headers });
}
