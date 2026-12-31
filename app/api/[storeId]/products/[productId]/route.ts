import { conflictResponse, isMissingRecord } from '@/lib/prisma-errors';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { productSearchText } from '@/lib/search';
import { isPublicStore } from '@/lib/storefront-access';

// Allowed product statuses
const VALID_STATUSES = ['draft', 'active', 'archived'] as const;
type Status = (typeof VALID_STATUSES)[number];

export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeId: string; productId: string }> },
) {
  const { storeId, productId } = await params;
  if (!productId) {
    return new NextResponse('Product id is required', { status: 400 });
  }
  try {
    if (!(await isPublicStore(storeId))) {
      return new NextResponse('Shop not found', { status: 404 });
    }

    const product = await prismadb.product.findUnique({
      where: { id: productId, storeId, status: 'active', category: { storeId } },
      include: {
        category: true,
        variants: {
          where: { color: { storeId }, size: { storeId } },
          include: {
            color: true,
            size: true,
            images: true,
          },
        },
      },
    });
    if (!product) {
      return new NextResponse('Not found', { status: 404 });
    }
    return NextResponse.json(product);
  } catch (error) {
    console.error('[PRODUCT_PUBLIC_GET]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ storeId: string; productId: string }> },
) {
  try {
    const { storeId, productId } = await params;
    const { userId } = await auth();
    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }
    const body = await req.json();
    const { name, description, status, isFeatured, categoryId } = body;

    if (!name) {
      return new NextResponse('Name is required', { status: 400 });
    }
    if (status && !VALID_STATUSES.includes(status as Status)) {
      return new NextResponse('Invalid status value', { status: 400 });
    }
    if (!storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    // Verify access to the shop
    const store = await findManagedStore(userId, storeId);
    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    // Prepare update payload
    const updateData: any = { name, searchText: productSearchText(String(name)), description, isFeatured };
    if (status) updateData.status = status;
    if (categoryId) {
      const category = await prismadb.category.findUnique({ where: { id: categoryId, storeId } });
      if (!category) return new NextResponse('Category not found', { status: 404 });
      updateData.categoryId = categoryId;
    }

    const updated = await prismadb.product.update({
      where: { id: productId, storeId },
      data: updateData,
    });
    const category = await prismadb.category.findUnique({
      where: { id: updated.categoryId, storeId },
    });

    return NextResponse.json({ success: true, data: { ...updated, category } });
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.error('[PRODUCT_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ storeId: string; productId: string }> },
) {
  try {
    const { storeId, productId } = await params;
    const { userId } = await auth();
    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    // Verify access to the shop
    const store = await findManagedStore(userId, storeId);
    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    // Perform deletion in a single transaction
    await prismadb.$transaction([
      prismadb.productVariant.deleteMany({ where: { productId, product: { storeId } } }),
      prismadb.product.delete({ where: { id: productId, storeId } }),
    ]);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.error('[PRODUCT_DELETE]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
