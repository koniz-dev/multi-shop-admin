import { NextResponse } from 'next/server';
import { conflictResponse } from '@/lib/prisma-errors';
import { auth } from '@clerk/nextjs/server';
import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeId: string; productId: string }> },
) {
  const { storeId, productId } = await params;
  if (!storeId || !productId)
    return new NextResponse('Missing parameters', { status: 400 });

  if (!(await isPublicStore(storeId))) {
    return new NextResponse('Shop not found', { status: 404 });
  }

  const variants = await prismadb.productVariant.findMany({
    where: { productId, product: { storeId, status: 'active' }, color: { storeId }, size: { storeId } },
    include: { color: true, size: true, images: true },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(variants);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeId: string; productId: string }> },
) {
  const { storeId, productId } = await params;
  const { userId } = await auth();
  if (!userId) return new NextResponse('Unauthenticated', { status: 403 });

  const body = await req.json();
  const { images, sku, price, stock, sizeId, colorId, status } = body;

  if (!images || !images.length) {
    return new NextResponse('Images are required', { status: 400 });
  }

  if (price == null) {
    return new NextResponse('Price is required', { status: 400 });
  }

  if (stock == null) {
    return new NextResponse('Stock is required', { status: 400 });
  }

  if (!sizeId) {
    return new NextResponse('Size is required', { status: 400 });
  }

  if (!colorId) {
    return new NextResponse('Color is required', { status: 400 });
  }

  const store = await findManagedStore(userId, storeId);
  if (!store) return new NextResponse('Unauthorized', { status: 403 });

  const [product, size, color] = await Promise.all([
    prismadb.product.findUnique({ where: { id: productId, storeId } }),
    prismadb.size.findUnique({ where: { id: sizeId, storeId } }),
    prismadb.color.findUnique({ where: { id: colorId, storeId } }),
  ]);
  if (!product || !size || !color) {
    return new NextResponse('Product, size or color not found', { status: 404 });
  }

  try {
    const variant = await prismadb.productVariant.create({
      data: {
        productId,
        sku: sku || null,
        price: Number(price),
        stock: Number(stock),
        sizeId,
        colorId,
        status,
        images: {
          createMany: {
            data: images.map(({ url }: { url: string }) => ({ url })),
          },
        },
      },
      include: { color: true, size: true, images: true },
    });
    return NextResponse.json(variant);
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.error('[PRODUCT_VARIANT_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
