import { NextResponse } from 'next/server';
import { conflictResponse } from '@/lib/prisma-errors';
import { auth } from '@clerk/nextjs/server';

import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

export async function POST(
  req: Request,
  props: { params: Promise<{ storeId: string }> },
) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    const body = await req.json();

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!body.label) {
      return new NextResponse('Label is required', { status: 400 });
    }

    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    const size = await prismadb.size.create({
      data: {
        label: body.label,
        guideImageUrl: body?.guideImageUrl,
        storeId: params.storeId,
      },
    });

    return NextResponse.json(size);
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[SIZES_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function GET(
  req: Request,
  props: { params: Promise<{ storeId: string }> },
) {
  const params = await props.params;
  try {
    if (!params.storeId) {
      return new NextResponse('Store id is required', { status: 400 });
    }

    if (!(await isPublicStore(params.storeId))) {
      return new NextResponse('Shop not found', { status: 404 });
    }

    const sizes = await prismadb.size.findMany({
      where: {
        storeId: params.storeId,
      },
    });

    return NextResponse.json(sizes);
  } catch (error) {
    console.log('[SIZES_GET]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
