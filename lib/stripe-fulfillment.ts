import type Stripe from 'stripe';

import prismadb from '@/lib/prismadb';
import { stripe } from '@/lib/stripe';
import { transaction } from '@/lib/transaction';

const objectId = /^[a-f\d]{24}$/i;
type Outcome = 'PAID' | 'RELEASED';

function isSettled(session: Stripe.Checkout.Session) {
  return session.payment_status === 'paid'
    || (session.payment_status === 'no_payment_required' && session.status === 'complete' && session.amount_total === 0);
}

export async function applyCheckoutSession(session: Stripe.Checkout.Session, outcome: Outcome) {
  const metadata = session.metadata;
  const orderId = metadata?.orderId;
  if (session.mode !== 'payment' || !orderId || !objectId.test(orderId)) return;
  if (outcome === 'PAID' && !isSettled(session)) return;
  if (outcome === 'RELEASED' && session.payment_status !== 'unpaid') return;

  const details = session.customer_details;
  const address = details?.address;
  const customer = {
    isPaid: true,
    address: [address?.line1, address?.line2, address?.city, address?.state, address?.postal_code, address?.country]
      .filter(Boolean).join(', '),
    phone: details?.phone ?? '',
  };

  await transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { checkout: true, orderItems: true },
    });
    if (!order || order.isPaid) return;
    if (metadata?.storeId && metadata.storeId !== order.storeId) return;

    const reservation = order.checkout;
    if (reservation) {
      if (reservation.storeId !== order.storeId
        || metadata?.storeId !== order.storeId
        || metadata.reservationId !== reservation.id
        || session.client_reference_id !== order.id
        || (reservation.stripeSessionId && reservation.stripeSessionId !== session.id)
        || session.currency !== 'usd'
        || session.amount_total !== reservation.amount) {
        throw new Error(`Stripe Checkout session does not match reservation ${reservation.id}`);
      }
      const claimed = await tx.checkoutReservation.updateMany({
        where: { id: reservation.id, state: 'RESERVED' },
        data: { state: outcome, stripeSessionId: session.id },
      });
      if (!claimed.count) {
        // A paid session after stock was returned needs manual reconciliation.
        if (outcome === 'PAID' && reservation.state === 'RELEASED') {
          await tx.order.update({ where: { id: orderId }, data: { ...customer, inventoryReview: true } });
        }
        return;
      }

      if (outcome === 'PAID') {
        await tx.order.update({ where: { id: orderId }, data: customer });
      } else {
        for (const item of order.orderItems) {
          await tx.productVariant.updateMany({
            where: { id: item.variantId, product: { storeId: order.storeId } },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
      return;
    }

    // Sessions opened before this release already contain an orderId only.
    if (metadata?.reservationId || outcome !== 'PAID') return;
    const claimed = await tx.order.updateMany({ where: { id: orderId, isPaid: false }, data: customer });
    if (!claimed.count) return;
    let inventoryReview = false;
    for (const item of order.orderItems) {
      const updated = await tx.productVariant.updateMany({
        where: { id: item.variantId, stock: { gte: item.quantity }, product: { storeId: order.storeId } },
        data: { stock: { decrement: item.quantity } },
      });
      if (!updated.count) inventoryReview = true;
    }
    if (inventoryReview) {
      await tx.order.update({ where: { id: orderId }, data: { inventoryReview: true } });
    }
  });
}

export async function reconcileExpiredReservations(storeId: string) {
  const now = new Date();
  const old = await prismadb.checkoutReservation.findMany({
    where: { storeId, state: 'RESERVED', reconcileAt: { lte: now } },
    orderBy: { reconcileAt: 'asc' },
    take: 10,
    select: { id: true, stripeSessionId: true },
  });
  await Promise.all(old.map(async ({ id, stripeSessionId }) => {
    try {
      const claimedReconciliation = await prismadb.checkoutReservation.updateMany({
        where: { id, state: 'RESERVED', reconcileAt: { lte: now } },
        data: { reconcileAt: new Date(now.getTime() + 60_000) },
      });
      if (!claimedReconciliation.count) return;
      if (stripeSessionId) {
        const session = await stripe.checkout.sessions.retrieve(stripeSessionId, { timeout: 4_000, maxNetworkRetries: 0 });
        if (isSettled(session)) await applyCheckoutSession(session, 'PAID');
        if (session.status === 'expired' && session.payment_status === 'unpaid') {
          await applyCheckoutSession(session, 'RELEASED');
        }
        return;
      }
      // No checkout URL was returned unless its session ID was first stored.
      await transaction(async (tx) => {
        const reservation = await tx.checkoutReservation.findUnique({
          where: { id },
          include: { order: { include: { orderItems: true } } },
        });
        if (!reservation || reservation.stripeSessionId || reservation.state !== 'RESERVED') return;
        const claimed = await tx.checkoutReservation.updateMany({
          where: { id, state: 'RESERVED', OR: [{ stripeSessionId: null }, { stripeSessionId: { isSet: false } }] },
          data: { state: 'RELEASED' },
        });
        if (!claimed.count) return;
        for (const item of reservation.order.orderItems) {
          await tx.productVariant.updateMany({
            where: { id: item.variantId, product: { storeId: reservation.storeId } },
            data: { stock: { increment: item.quantity } },
          });
        }
      });
    } catch (error) {
      console.error('[STRIPE_RECONCILIATION]', id, error);
    }
  }));
}
