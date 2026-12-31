import { conflictResponse, isMissingRecord } from '@/lib/prisma-errors';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

import { findManagedStore } from '@/lib/store-access';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';

export async function GET(req: Request, props: { params: Promise<{ storeId: string; billboardId: string }> }) {
  const params = await props.params;
  try {
    if (!params.billboardId) {
      return new NextResponse('Billboard id is required', { status: 400 });
    }

    if (!(await isPublicStore(params.storeId))) {
      return new NextResponse('Shop not found', { status: 404 });
    }

    const billboard = await prismadb.billboard.findUnique({
      where: {
        id: params.billboardId,
        storeId: params.storeId,
      },
    });

    return NextResponse.json(billboard);
  } catch (error) {
    console.log('[BILLBOARD_GET]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  props: { params: Promise<{ billboardId: string; storeId: string }> }
) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!params.billboardId) {
      return new NextResponse('Billboard id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    // The home page points at its banner by id only, so the database cannot refuse this.
    const onHomePage = await prismadb.storefrontConfig.findFirst({
      where: { storeId: params.storeId, billboardId: params.billboardId },
      select: { id: true },
    });
    if (onHomePage) return new NextResponse('Still in use', { status: 409 });

    const billboard = await prismadb.billboard.delete({
      where: {
        id: params.billboardId,
        storeId: params.storeId,
      },
    });

    return NextResponse.json(billboard);
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[BILLBOARD_DELETE]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  props: { params: Promise<{ billboardId: string; storeId: string }> }
) {
  const params = await props.params;
  try {
    const { userId } = await auth();

    const body = await req.json();

    const { label, imageUrl } = body;

    if (!userId) {
      return new NextResponse('Unauthenticated', { status: 403 });
    }

    if (!label) {
      return new NextResponse('Label is required', { status: 400 });
    }

    if (!imageUrl) {
      return new NextResponse('Image URL is required', { status: 400 });
    }

    if (!params.billboardId) {
      return new NextResponse('Billboard id is required', { status: 400 });
    }

    const store = await findManagedStore(userId, params.storeId);

    if (!store) {
      return new NextResponse('Unauthorized', { status: 403 });
    }

    const billboard = await prismadb.billboard.update({
      where: {
        id: params.billboardId,
        storeId: params.storeId,
      },
      data: {
        label,
        imageUrl,
      },
    });

    return NextResponse.json(billboard);
  } catch (error) {
    if (isMissingRecord(error)) return new NextResponse('Not found', { status: 404 });
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.log('[BILLBOARD_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
