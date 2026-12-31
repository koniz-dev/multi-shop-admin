import 'server-only';

import { timeZone } from '@/i18n/config';
import { earned, orderStage, orderTotal, stageWhere } from '@/lib/order-state';
import prismadb from '@/lib/prismadb';

export const lowStockLimit = 5;

const monthKey = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' });

function recentMonths(now: Date) {
  const [year, month] = monthKey.format(now).split('-').map(Number);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 12 + index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

export async function getDashboard(storeId: string) {
  const monthNames = recentMonths(new Date());
  const orderItems = {
    where: { variant: { product: { storeId } } },
    select: { quantity: true, unitAmount: true, productName: true, variant: { select: { price: true, product: { select: { name: true } } } } },
  };
  const [checkoutSum, oldOrders, yearOrders, paidCount, reviewCount, toSendCount, recentOrders, lowStock, stock] = await Promise.all([
    prismadb.checkoutReservation.aggregate({ _sum: { amount: true }, where: { storeId, order: { is: earned } } }),
    // Orders from before checkout reservations have no stored amount, so their items are added up.
    prismadb.order.findMany({
      where: { storeId, ...earned, checkout: { is: null } }, select: { createdAt: true, checkout: { select: { amount: true } }, orderItems },
    }),
    prismadb.order.findMany({
      // A day early, because months start sooner in Vietnam than in UTC.
      where: { storeId, ...earned, checkout: { isNot: null }, createdAt: { gte: new Date(Date.parse(`${monthNames[0]}-01`) - 864e5) } },
      select: { createdAt: true, checkout: { select: { amount: true } } },
    }),
    prismadb.order.count({ where: { storeId, ...earned } }),
    prismadb.order.count({ where: { storeId, ...stageWhere('review') } }),
    prismadb.order.count({ where: { storeId, ...stageWhere('preparing') } }),
    prismadb.order.findMany({
      where: { storeId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      select: {
        id: true, createdAt: true, isPaid: true, inventoryReview: true, fulfillment: true, refundState: true,
        checkout: { select: { amount: true, state: true } },
        orderItems,
      },
    }),
    prismadb.productVariant.findMany({
      where: { product: { storeId, status: 'active' }, status: 'active', stock: { lte: lowStockLimit } },
      orderBy: [{ stock: 'asc' }, { id: 'asc' }],
      take: 5,
      select: {
        id: true, stock: true, productId: true,
        product: { select: { name: true } },
        color: { select: { name: true } },
        size: { select: { label: true } },
        images: { take: 1, orderBy: { id: 'asc' }, select: { url: true } },
      },
    }),
    prismadb.productVariant.aggregate({
      _sum: { stock: true },
      where: { product: { storeId, status: 'active' }, status: 'active' },
    }),
  ]);

  const months = new Map(monthNames.map((month) => [month, 0]));
  const add = (createdAt: Date, total: number) => {
    const month = monthKey.format(createdAt);
    if (months.has(month)) months.set(month, months.get(month)! + total);
  };
  for (const order of yearOrders) add(order.createdAt, order.checkout!.amount / 100);
  let revenue = (checkoutSum._sum.amount ?? 0) / 100;
  for (const order of oldOrders) {
    const total = orderTotal(order);
    revenue += total;
    add(order.createdAt, total);
  }

  return {
    revenue,
    paidCount,
    stock: stock._sum.stock ?? 0,
    reviewCount,
    toSendCount,
    months: Array.from(months, ([month, total]) => ({ month, total })),
    lowStock,
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      createdAt: order.createdAt,
      total: orderTotal(order),
      stage: orderStage(order),
      products: order.orderItems.map((item) => item.productName ?? item.variant.product.name).join(', '),
    })),
  };
}
