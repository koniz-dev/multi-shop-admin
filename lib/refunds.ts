import Stripe from 'stripe';

import prismadb from '@/lib/prismadb';
import { stripe } from '@/lib/stripe';
import { transaction } from '@/lib/transaction';

export class RefundError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const options = { timeout: 10_000, maxNetworkRetries: 1 };
const unset = <K extends string>(key: K) => [{ [key]: null }, { [key]: { isSet: false } }];

/** Orders that have not been refunded, and are not about to be. */
export const notRefunding = { OR: [...unset('refundState'), { refundState: 'FAILED' as const }] };

async function settle(orderId: string, refund: Pick<Stripe.Refund, 'status' | 'created'>) {
  if (refund.status === 'failed' || refund.status === 'canceled') {
    await prismadb.order.updateMany({ where: { id: orderId }, data: { refundState: 'FAILED', refundedAt: null } });
    return 'FAILED' as const;
  }
  if (refund.status !== 'succeeded') {
    await prismadb.order.updateMany({ where: { id: orderId, ...notRefunding }, data: { refundState: 'PENDING' } });
    return 'PENDING' as const;
  }
  await transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { orderItems: true } });
    if (!order || order.refundState === 'REFUNDED') return;
    const restock = !!order.refundRestock && !order.restockedAt;
    await tx.order.update({
      where: { id: orderId },
      data: {
        refundState: 'REFUNDED', refundedAt: new Date(refund.created * 1000), inventoryReview: false,
        ...(restock ? { restockedAt: new Date() } : {}),
      },
    });
    if (!restock) return;
    for (const item of order.orderItems) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId, product: { storeId: order.storeId } },
        data: { stock: { increment: item.quantity } },
      });
    }
  });
  return 'REFUNDED' as const;
}

async function sessionPayment(sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {}, options);
  return typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
}

/** Gives the buyer the full amount back. Safe to call again when the answer was lost. */
export async function refundOrder(storeId: string, orderId: string, restock: boolean) {
  const order = await prismadb.order.findUnique({ where: { id: orderId, storeId }, include: { checkout: true } });
  if (!order) throw new RefundError(404, 'Order not found');
  const sessionId = order.checkout?.stripeSessionId;
  if (!order.isPaid || !order.checkout?.amount || !sessionId) throw new RefundError(409, 'Order has no payment to refund');
  if (order.refundState === 'REFUNDED') throw new RefundError(409, 'Order is already refunded');

  let attempt = order.refundAttempt ?? 0;
  if (order.refundState !== 'PENDING') {
    // Stock that was never taken for this order must not be added back.
    const held = order.checkout.state === 'PAID';
    attempt++;
    const claimed = await prismadb.order.updateMany({
      where: { id: orderId, ...notRefunding },
      data: { refundState: 'PENDING', refundAttempt: attempt, refundRestock: restock && held },
    });
    if (!claimed.count) throw new RefundError(409, 'A refund is already running');
  }

  try {
    const payment = await sessionPayment(sessionId);
    if (!payment) throw new RefundError(409, 'Order has no payment to refund');
    // The shop may have refunded it on Stripe already.
    const existing = (await stripe.refunds.list({ payment_intent: payment, limit: 100 }, options)).data
      .find((refund) => refund.amount === order.checkout!.amount && refund.status !== 'failed' && refund.status !== 'canceled');
    const refund = existing ?? await stripe.refunds.create(
      { payment_intent: payment, reason: 'requested_by_customer', metadata: { orderId } },
      { ...options, idempotencyKey: `refund:${orderId}:${attempt}` },
    );
    return await settle(orderId, refund);
  } catch (error) {
    // Stripe answered no. After a lost connection the refund may exist, so it stays pending and can be checked again.
    const refused = error instanceof RefundError || error instanceof Stripe.errors.StripeInvalidRequestError;
    if (refused) await prismadb.order.updateMany({ where: { id: orderId, refundState: 'PENDING' }, data: { refundState: 'FAILED' } });
    console.error('[ORDER_REFUND]', orderId, error instanceof Error ? error.message : error);
    if (error instanceof RefundError) throw error;
    return refused ? 'FAILED' as const : 'PENDING' as const;
  }
}

/** Follows refunds that finish later, or that were made on Stripe. */
export async function applyRefund(refund: Stripe.Refund) {
  const payment = typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id;
  if (!payment) return;
  const [session] = (await stripe.checkout.sessions.list({ payment_intent: payment, limit: 1 }, options)).data;
  if (!session) return;
  const reservation = await prismadb.checkoutReservation.findFirst({
    where: { stripeSessionId: session.id },
    select: { orderId: true, amount: true },
  });
  // A partial refund made on Stripe leaves the order as it is.
  if (!reservation || refund.amount !== reservation.amount) return;
  // Events can arrive late, or be about an earlier try. Ask Stripe what holds now.
  const { data } = await stripe.refunds.list({ payment_intent: payment, limit: 100 }, options);
  const full = data.filter((item) => item.amount === reservation.amount);
  const current = full.find((item) => item.status !== 'failed' && item.status !== 'canceled') ?? full[0];
  if (current) await settle(reservation.orderId, current);
}
