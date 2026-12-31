import type { CheckoutState, FulfillmentStatus, Prisma, RefundState } from '@prisma/client';

/** One step in an order's life, as the shop sees it. */
export const orderStages = ['review', 'preparing', 'shipped', 'delivered', 'pending', 'closed', 'refunded'] as const;
export type OrderStage = (typeof orderStages)[number];

export function orderStage(order: {
  isPaid: boolean;
  inventoryReview: boolean | null;
  fulfillment: FulfillmentStatus | null;
  refundState: RefundState | null;
  checkout: { state: CheckoutState } | null;
}): OrderStage {
  if (order.refundState === 'REFUNDED') return 'refunded';
  if (order.inventoryReview) return 'review';
  if (!order.isPaid) return order.checkout?.state === 'RELEASED' ? 'closed' : 'pending';
  if (order.fulfillment === 'SHIPPED') return 'shipped';
  return order.fulfillment === 'DELIVERED' ? 'delivered' : 'preparing';
}

// MongoDB keeps "missing" and "null" apart, and a plain filter finds only one of them.
const notRefunded: Prisma.OrderWhereInput = {
  OR: [{ refundState: null }, { refundState: { isSet: false } }, { refundState: { in: ['PENDING', 'FAILED'] } }],
};
const settled: Prisma.OrderWhereInput = {
  OR: [{ inventoryReview: null }, { inventoryReview: { isSet: false } }, { inventoryReview: false }],
};

/** Paid and not given back. */
export const earned: Prisma.OrderWhereInput = { isPaid: true, AND: [notRefunded] };

/** The database's version of orderStage. */
export function stageWhere(stage: OrderStage): Prisma.OrderWhereInput {
  switch (stage) {
    case 'refunded': return { refundState: 'REFUNDED' };
    case 'review': return { inventoryReview: true, AND: [notRefunded] };
    case 'closed': return { isPaid: false, checkout: { is: { state: 'RELEASED' } }, AND: [notRefunded, settled] };
    case 'pending': return {
      isPaid: false,
      AND: [notRefunded, settled, { OR: [{ checkout: { is: null } }, { checkout: { is: { state: { in: ['RESERVED', 'PAID'] } } } }] }],
    };
    case 'preparing': return {
      isPaid: true,
      AND: [notRefunded, settled, { OR: [{ fulfillment: null }, { fulfillment: { isSet: false } }, { fulfillment: 'PREPARING' }] }],
    };
    default: return { isPaid: true, fulfillment: stage === 'shipped' ? 'SHIPPED' : 'DELIVERED', AND: [notRefunded, settled] };
  }
}

/** The short form people read out. Also shown on the storefront. */
export const orderNumber = (id: string) => id.slice(-6).toUpperCase();

// Orders from before checkout reservations have no stored amount.
export function orderTotal(order: {
  checkout: { amount: number } | null;
  orderItems: { quantity: number; unitAmount: number | null; variant: { price: number } }[];
}) {
  if (order.checkout) return order.checkout.amount / 100;
  return order.orderItems.reduce(
    (sum, item) => sum + (item.unitAmount === null ? item.variant.price : item.unitAmount / 100) * item.quantity, 0,
  );
}

/** What was added to, or taken off, the price of the goods. */
export const orderCharges = (checkout: { shippingAmount: number | null; discountAmount: number | null; discountCode: string | null } | null) => ({
  shipping: (checkout?.shippingAmount ?? 0) / 100,
  discount: (checkout?.discountAmount ?? 0) / 100,
  code: checkout?.discountCode ?? null,
});
