import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { RefundError, refundOrder } from '@/lib/refunds';
import { findManagedStore } from '@/lib/store-access';

export async function POST(req: Request, { params }: { params: Promise<{ storeId: string; orderId: string }> }) {
  const { storeId, orderId } = await params;
  try {
    const { userId } = await auth();
    if (!userId || !await findManagedStore(userId, storeId)) return new NextResponse('Unauthorized', { status: 403 });
    const input = z.object({ restock: z.boolean() }).safeParse(await req.json().catch(() => null));
    if (!input.success || !/^[a-f\d]{24}$/i.test(orderId)) return new NextResponse('Invalid refund', { status: 400 });
    return NextResponse.json({ result: await refundOrder(storeId, orderId, input.data.restock) });
  } catch (error) {
    if (error instanceof RefundError) return new NextResponse(error.message, { status: error.status });
    console.error('[ORDER_REFUND]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
