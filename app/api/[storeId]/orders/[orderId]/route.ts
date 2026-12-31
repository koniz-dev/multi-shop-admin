import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { orderCharges, orderStage, orderTotal } from '@/lib/order-state';
import prismadb from '@/lib/prismadb';
import { notRefunding } from '@/lib/refunds';
import { orderSearchText } from '@/lib/search';
import { findManagedStore } from '@/lib/store-access';

type Props = { params: Promise<{ storeId: string; orderId: string }> };

const objectId = /^[a-f\d]{24}$/i;
const text = z.string().trim().max(80);
const update = z.object({
  fulfillment: z.enum(['PREPARING', 'SHIPPED', 'DELIVERED']),
  carrier: text,
  trackingCode: text,
});

/** The buyer's view. The key from their email stands in for an account. */
export async function GET(req: Request, { params }: Props) {
  const { storeId, orderId } = await params;
  const key = new URL(req.url).searchParams.get('key');
  const headers = { 'Cache-Control': 'no-store' };
  if (!objectId.test(storeId) || !objectId.test(orderId) || !key || !/^[\w-]{32}$/.test(key)) {
    return new NextResponse('Order not found', { status: 404, headers });
  }
  try {
    const order = await prismadb.order.findFirst({
      where: { id: orderId, storeId, trackingToken: key, isPaid: true },
      include: {
        checkout: { select: { amount: true, state: true, shippingAmount: true, discountAmount: true, discountCode: true } },
        orderItems: {
          orderBy: { id: 'asc' },
          include: {
            variant: {
              select: {
                price: true, product: { select: { name: true } }, color: { select: { name: true } }, size: { select: { label: true } },
                images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } },
              },
            },
          },
        },
      },
    });
    if (!order) return new NextResponse('Order not found', { status: 404, headers });
    const stage = orderStage(order);
    return NextResponse.json({
      id: order.id,
      createdAt: order.createdAt,
      // A stock problem is for the shop to settle first.
      status: stage === 'shipped' || stage === 'delivered' || stage === 'refunded' ? stage : 'preparing',
      refundedAt: order.refundState === 'REFUNDED' ? order.refundedAt : null,
      ...orderCharges(order.checkout),
      carrier: order.carrier,
      trackingCode: order.trackingCode,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      address: order.address,
      total: orderTotal(order),
      items: order.orderItems.map((item) => ({
        id: item.id,
        name: item.productName ?? item.variant.product.name,
        color: item.variant.color.name,
        size: item.variant.size.label,
        image: item.variant.images[0]?.url,
        quantity: item.quantity,
        price: item.unitAmount === null ? item.variant.price : item.unitAmount / 100,
      })),
    }, { headers });
  } catch (error) {
    console.error('[ORDER_GET]', error);
    return new NextResponse('Internal error', { status: 500, headers });
  }
}

export async function PATCH(req: Request, { params }: Props) {
  const { storeId, orderId } = await params;
  try {
    const { userId } = await auth();
    if (!userId) return new NextResponse('Unauthenticated', { status: 403 });
    const input = update.safeParse(await req.json().catch(() => null));
    if (!input.success || !objectId.test(orderId)) return new NextResponse('Invalid delivery details', { status: 400 });
    if (!await findManagedStore(userId, storeId)) return new NextResponse('Unauthorized', { status: 403 });

    const order = await prismadb.order.findUnique({
      where: { id: orderId, storeId },
      include: { orderItems: { select: { productName: true } } },
    });
    if (!order) return new NextResponse('Not found', { status: 404 });
    if (!order.isPaid) return new NextResponse('Order is not paid', { status: 409 });

    const { fulfillment, carrier, trackingCode } = input.data;
    const now = new Date();
    const sent = fulfillment !== 'PREPARING';
    const code = sent ? trackingCode || null : null;
    const updated = await prismadb.order.updateMany({
      // Goods must not leave while the money is going back.
      where: { id: orderId, ...notRefunding },
      data: {
        fulfillment,
        carrier: sent ? carrier || null : null,
        trackingCode: code,
        searchText: orderSearchText({ ...order, trackingCode: code }),
        shippedAt: sent ? order.shippedAt ?? now : null,
        deliveredAt: fulfillment === 'DELIVERED' ? order.deliveredAt ?? now : null,
        // Sending the goods settles an order that was held for a stock check.
        ...(sent ? { inventoryReview: false } : {}),
      },
    });
    if (!updated.count) return new NextResponse('Order is refunded', { status: 409 });
    return NextResponse.json({ id: orderId, fulfillment });
  } catch (error) {
    console.error('[ORDER_PATCH]', error);
    return new NextResponse('Internal error', { status: 500 });
  }
}
