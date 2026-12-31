import { NextResponse } from 'next/server';
import { conflictResponse } from '@/lib/prisma-errors';
import { auth } from '@clerk/nextjs/server';

import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

export async function POST(req: Request, props: { params: Promise<{ storeId: string }> }) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    const body = await req.json();

    const { name, billboardId } = body;

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!name) {
      return new NextResponse('Name is required', { status: 400 });
    }

    if (!billboardId) {
      return new NextResponse('Billboard ID is required', { status: 400 });
    }

    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    const billboard = await prismadb.billboard.findUnique({
      where: { id: billboardId, storeId: params.storeId },
    });
    if (!billboard) return new NextResponse('Billboard not found', { status: 404 });

    const category = await prismadb.category.create({
      data: {
        name,
        billboardId,
        storeId: params.storeId,
      },
    });

    return NextResponse.json(category);
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[CATEGORIES_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function GET(req: Request, props: { params: Promise<{ storeId: string }> }) {
  const params = await props.params;
  try {
    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    if (!(await isPublicStore(params.storeId))) {
      return new NextResponse('Shop not found', { status: 404 });
    }

    const categories = await prismadb.category.findMany({
      where: {
        storeId: params.storeId,
      },
      include: {
        products: {
          where: { status: 'active', variants: { some: { status: 'active', images: { some: {} } } } },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            variants: {
              where: { status: 'active', images: { some: {} } },
              orderBy: { id: 'asc' },
              take: 1,
              select: { images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } } },
            },
          },
        },
      },
    });

    // A category has no picture of its own, so it borrows one from its newest product.
    return NextResponse.json(categories.map(({ products, ...category }) => ({
      ...category, imageUrl: products[0]?.variants[0]?.images[0]?.url ?? null,
    })));
  } catch (error) {
    console.log('[CATEGORIES_GET]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
