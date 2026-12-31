import type { Prisma } from '@prisma/client';
import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { hideBuyer, sampleBuyer } from '@/lib/demo';
import { orderStage, orderStages, orderTotal, stageWhere } from '@/lib/order-state';
import prismadb from '@/lib/prismadb';
import { hasWords, searchWords } from '@/lib/search';
import { requireViewableStore } from '@/lib/store-access';
import { lastPage, pageSize, readTable, type TableParams } from '@/lib/table-query';
import { OrdersTable } from './components/table';

export async function generateMetadata() {
  return { title: (await getTranslations('orders'))('title') };
}

export default async function OrdersPage({ params, searchParams }: {
  params: Promise<{ storeId: string }>;
  searchParams: TableParams;
}) {
  const { storeId } = await params;
  const { readOnly } = await requireViewableStore(storeId);
  const query = await readTable(searchParams, orderStages, ['createdAt', 'total'], 'createdAt');
  const where: Prisma.OrderWhereInput = {
    // Searching must not reveal what hideBuyer hides.
    storeId, AND: [...(readOnly && query.q ? [sampleBuyer] : []), ...hasWords(searchWords(query.q)), ...(query.status ? [stageWhere(query.status)] : [])],
  };
  const [t, total, all, ...stageCounts] = await Promise.all([
    getTranslations('orders'),
    prismadb.order.count({ where }),
    prismadb.order.count({ where: { storeId } }),
    ...orderStages.map((stage) => prismadb.order.count({ where: { storeId, ...stageWhere(stage) } })),
  ]);
  const page = lastPage(query.page, total);
  const orders = await prismadb.order.findMany({
    where,
    orderBy: query.sort === 'total'
      ? [{ checkout: { amount: query.direction } }, { id: 'desc' }]
      : [{ createdAt: query.direction }, { id: 'desc' }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true, phone: true, address: true, isPaid: true, inventoryReview: true, fulfillment: true, refundState: true, customerName: true, customerEmail: true, createdAt: true,
      checkout: { select: { amount: true, state: true } },
      orderItems: {
        where: { variant: { product: { storeId } } },
        select: { quantity: true, unitAmount: true, productName: true, variant: { select: { price: true, product: { select: { name: true } } } } },
      },
    },
  });
  const counts = Object.fromEntries(orderStages.map((stage, index) => [stage, stageCounts[index]]));
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')} />
      <OrdersTable state={{ ...query, page, pageSize, total, counts: { ...counts, all } }} data={orders.map((order) => (readOnly ? hideBuyer(order) : order)).map((order) => ({
        id: order.id,
        customer: order.customerName ?? '',
        phone: order.phone,
        address: order.address,
        createdAt: order.createdAt,
        total: orderTotal(order),
        stage: orderStage(order),
        units: order.orderItems.reduce((sum, item) => sum + item.quantity, 0),
        products: order.orderItems.map((item) => item.productName ?? item.variant.product.name).join(', '),
      }))} />
    </div>
  );
}
