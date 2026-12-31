import { conflictResponse, isMissingRecord } from '@/lib/prisma-errors';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

export async function GET(req: Request, props: { params: Promise<{ storeId: string; categoryId: string }> }) {
  const params = await props.params;
  try {
    if (!params.categoryId) {
      return new NextResponse('Category id is required', { status: 400 });
    }

    if (!(await isPublicStore(params.storeId))) {
      return new NextResponse('Shop not found', { status: 404 });
    }

    const category = await prismadb.category.findUnique({
      where: {
        id: params.categoryId,
        storeId: params.storeId,
        billboard: { storeId: params.storeId },
      },
      include: {
        billboard: true,
      },
    });

    return NextResponse.json(category);
  } catch (error) {
    console.log('[CATEGORY_GET]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  props: { params: Promise<{ categoryId: string; storeId: string }> }
) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!params.categoryId) {
      return new NextResponse('Category id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    const category = await prismadb.category.delete({
      where: {
        id: params.categoryId,
        storeId: params.storeId,
      },
    });

    return NextResponse.json(category);
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[CATEGORY_DELETE]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  props: { params: Promise<{ categoryId: string; storeId: string }> }
) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    const body = await req.json();

    const { name, billboardId } = body;

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!billboardId) {
      return new NextResponse('Billboard ID is required', { status: 400 });
    }

    if (!name) {
      return new NextResponse('Name is required', { status: 400 });
    }

    if (!params.categoryId) {
      return new NextResponse('Category id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    const billboard = await prismadb.billboard.findUnique({
      where: { id: billboardId, storeId: params.storeId },
    });
    if (!billboard) return new NextResponse('Billboard not found', { status: 404 });

    const category = await prismadb.category.update({
      where: {
        id: params.categoryId,
        storeId: params.storeId,
      },
      data: {
        name,
        billboardId,
      },
    });

    return NextResponse.json(category);
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[CATEGORY_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
