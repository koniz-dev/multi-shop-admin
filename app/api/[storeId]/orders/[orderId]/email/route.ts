import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

import { sendOrderEmail } from '@/lib/order-email';
import prismadb from '@/lib/prismadb';
import { findManagedStore } from '@/lib/store-access';

export async function POST(_req: Request, { params }: { params: Promise<{ storeId: string; orderId: string }> }) {
  const { storeId, orderId } = await params;
  try {
    const { userId } = await auth();
    if (!userId) return new NextResponse('Unauthenticated', { status: 403 });
    if (!await findManagedStore(userId, storeId)) return new NextResponse('Unauthorized', { status: 403 });
    const email = /^[a-f\d]{24}$/i.test(orderId)
      ? await prismadb.orderEmail.findFirst({ where: { orderId, order: { storeId } }, select: { id: true } })
      : null;
    if (!email) return new NextResponse('Not found', { status: 404 });

    const result = await sendOrderEmail(orderId);
    if (result === 'busy') return new NextResponse('Email was just sent', { status: 409 });
    return NextResponse.json({ result });
  } catch (error) {
    console.error('[ORDER_EMAIL_POST]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
