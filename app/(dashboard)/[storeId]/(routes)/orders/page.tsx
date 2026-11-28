import { requireManagedStore } from '@/lib/store-access';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';

import prismadb from '@/lib/prismadb';
import { formatter } from '@/lib/utils';

import { OrderColumn } from './components/columns';
import { OrderClient } from './components/client';

const OrdersPage = async (props: { params: Promise<{ storeId: string }> }) => {
  const params = await props.params;
  await requireManagedStore(params.storeId);
  const orders = await prismadb.order.findMany({
    where: {
      storeId: params.storeId,
    },
    include: {
      checkout: { select: { amount: true, state: true } },
      orderItems: {
        where: { variant: { product: { storeId: params.storeId } } },
        include: {
          variant: {
            include: {
              product: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  const formattedOrders: OrderColumn[] = orders.map((order) => ({
    id: order.id,
    phone: order.phone,
    address: order.address,
    products: order.orderItems
      .map((oi) => oi.productName ?? oi.variant?.product.name ?? '—')
      .join(', '),
    totalPrice: formatter.format(
      order.checkout ? order.checkout.amount / 100 : order.orderItems.reduce((sum, oi) => {
        const price = oi.variant?.price ?? 0;
        return sum + price * oi.quantity;
      }, 0),
    ),
    status: order.inventoryReview ? 'Inventory review' : order.isPaid ? 'Paid' : order.checkout?.state === 'RELEASED' ? 'Closed' : 'Pending',
    created: format(order.createdAt, 'MMMM do, yyyy', { locale: enUS }),
  }));

  return (
    <div className="flex flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <OrderClient data={formattedOrders} />
      </div>
    </div>
  );
};

export default OrdersPage;
