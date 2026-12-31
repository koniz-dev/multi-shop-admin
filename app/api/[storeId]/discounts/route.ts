import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

import { discountInput } from '@/lib/discounts';
import { conflictResponse } from '@/lib/prisma-errors';
import prismadb from '@/lib/prismadb';
import { findManagedStore } from '@/lib/store-access';

export async function POST(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  try {
    const { userId } = await auth();
    if (!userId || !await findManagedStore(userId, storeId)) return new NextResponse('Unauthorized', { status: 403 });
    const input = discountInput.safeParse(await req.json().catch(() => null));
    if (!input.success) return new NextResponse('Invalid discount', { status: 400 });
    const { id } = await prismadb.discount.create({ data: { ...input.data, storeId } });
    return NextResponse.json({ id });
  } catch (error) {
    const conflict = conflictResponse(error);
    if (conflict) return conflict;
    console.error('[DISCOUNTS_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
