import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

import { discountInput } from '@/lib/discounts';
import { conflictResponse } from '@/lib/prisma-errors';
import prismadb from '@/lib/prismadb';
import { findManagedStore } from '@/lib/store-access';

type Props = { params: Promise<{ storeId: string; discountId: string }> };

const objectId = /^[a-f\d]{24}$/i;

async function managed(storeId: string) {
  const { userId } = await auth();
  return !!userId && !!await findManagedStore(userId, storeId);
}

export async function PATCH(req: Request, { params }: Props) {
  const { storeId, discountId } = await params;
  try {
    if (!await managed(storeId)) return new NextResponse('Unauthorized', { status: 403 });
    const input = discountInput.safeParse(await req.json().catch(() => null));
    if (!input.success || !objectId.test(discountId)) return new NextResponse('Invalid discount', { status: 400 });
    const { count } = await prismadb.discount.updateMany({ where: { id: discountId, storeId }, data: input.data });
    return count ? NextResponse.json({ id: discountId }) : new NextResponse('Not found', { status: 404 });
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.error('[DISCOUNT_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Props) {
  const { storeId, discountId } = await params;
  try {
    if (!await managed(storeId)) return new NextResponse('Unauthorized', { status: 403 });
    if (!objectId.test(discountId)) return new NextResponse('Not found', { status: 404 });
    // Orders keep their own copy of the code and amount.
    const { count } = await prismadb.discount.deleteMany({ where: { id: discountId, storeId } });
    return count ? NextResponse.json({ id: discountId }) : new NextResponse('Not found', { status: 404 });
  } catch (error) {
    console.error('[DISCOUNT_DELETE]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
