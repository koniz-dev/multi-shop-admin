import { NextResponse } from 'next/server';
import { conflictResponse } from '@/lib/prisma-errors';
import { auth } from '@clerk/nextjs/server';

import { manageableStores } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';

export async function PATCH(req: Request, props: { params: Promise<{ storeId: string }> }) {
  const params = await props.params;
  try {
    const { userId } = await auth();
    const body = await req.json();

    const { name } = body;

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!name) {
      return new NextResponse('Name is required', { status: 400 });
    }

    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    const store = await prismadb.store.updateMany({
      where: {
        id: params.storeId,
        ...manageableStores(userId),
      },
      data: {
        name,
      },
    });

    if (!store.count) return new NextResponse('Not found', { status: 404 });
    return NextResponse.json(store);
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[STORE_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ storeId: string }> }) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    const store = await prismadb.store.deleteMany({
      where: {
        id: params.storeId,
        ...manageableStores(userId),
      },
    });

    if (!store.count) return new NextResponse('Not found', { status: 404 });
    return NextResponse.json(store);
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[STORE_DELETE]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
