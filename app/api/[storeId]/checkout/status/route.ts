import { NextResponse } from 'next/server';

import prismadb from '@/lib/prismadb';

export async function GET(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const sessionId = new URL(req.url).searchParams.get('session_id');
  const headers = { 'Cache-Control': 'no-store' };
  if (!/^[a-f\d]{24}$/i.test(storeId) || !sessionId || !/^cs_(?:test|live)_[a-z\d]{1,240}$/i.test(sessionId)) {
    return new NextResponse('Session not found', { status: 404, headers });
  }
  const reservation = await prismadb.checkoutReservation.findFirst({
    where: { storeId, stripeSessionId: sessionId },
    select: { state: true, order: { select: { id: true, isPaid: true, trackingToken: true } } },
  });
  if (!reservation) return new NextResponse('Session not found', { status: 404, headers });
  const status = reservation.order.isPaid ? 'paid' : reservation.state === 'RELEASED' ? 'closed' : 'pending';
  const { id, isPaid, trackingToken } = reservation.order;
  // Whoever holds the session ID paid for this order, so they may open it.
  return NextResponse.json({ status, order: isPaid && trackingToken ? { id, key: trackingToken } : undefined }, { headers });
}
