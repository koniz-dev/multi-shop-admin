import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import prismadb from '@/lib/prismadb';
import { manageableStores } from '@/lib/store-access';

const cents = z.number().int().min(0).max(99_999_999);
const input = z.object({ shippingFee: cents, freeShippingFrom: cents.min(1).nullable() });

export async function PATCH(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  try {
    const { userId } = await auth();
    if (!userId) return new NextResponse('Unauthenticated', { status: 403 });
    const data = input.safeParse(await req.json().catch(() => null));
    if (!data.success || !/^[a-f\d]{24}$/i.test(storeId)) return new NextResponse('Invalid shipping fee', { status: 400 });
    const { count } = await prismadb.store.updateMany({ where: { id: storeId, ...manageableStores(userId) }, data: data.data });
    return count ? NextResponse.json({ id: storeId }) : new NextResponse('Not found', { status: 404 });
  } catch (error) {
    console.error('[STORE_SHIPPING]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
