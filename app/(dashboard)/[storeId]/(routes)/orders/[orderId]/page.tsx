import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { StatusBadge, emailTone, orderTone } from '@/components/status-badge';
import { Thumb } from '@/components/thumb';
import { hideBuyer } from '@/lib/demo';
import { orderCharges, orderNumber, orderStage, orderTotal } from '@/lib/order-state';
import { mailErrors } from '@/lib/mailer';
import prismadb from '@/lib/prismadb';
import { requireViewableStore } from '@/lib/store-access';
import { Delivery } from './delivery';
import { Refund } from './refund';
import { ResendEmail } from './resend-email';

export default async function OrderPage({ params }: { params: Promise<{ storeId: string; orderId: string }> }) {
  const { storeId, orderId } = await params;
  const { readOnly } = await requireViewableStore(storeId);
  if (!/^[a-f\d]{24}$/i.test(orderId)) notFound();
  const [t, mailT, format, found] = await Promise.all([
    getTranslations('orders'),
    getTranslations('mail.errors'),
    getFormatter(),
    prismadb.order.findUnique({
      where: { id: orderId, storeId },
      select: {
        id: true, phone: true, address: true, isPaid: true, inventoryReview: true, createdAt: true,
        customerName: true, customerEmail: true, fulfillment: true, carrier: true, trackingCode: true, shippedAt: true, deliveredAt: true,
        refundState: true, refundedAt: true, restockedAt: true,
        email: { select: { status: true, attempts: true, sentAt: true, lastError: true } },
        checkout: {
          select: {
            amount: true, state: true, stripeSessionId: true, expiresAt: true, shippingAmount: true, discountAmount: true, discountCode: true,
          },
        },
        orderItems: {
          where: { variant: { product: { storeId } } },
          select: {
            id: true, quantity: true, unitAmount: true, productName: true,
            variant: {
              select: {
                id: true, price: true, sku: true, productId: true,
                product: { select: { name: true } }, color: { select: { name: true } }, size: { select: { label: true } },
                images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } },
              },
            },
          },
        },
      },
    }),
  ]);
  if (!found) notFound();
  const order = readOnly ? hideBuyer(found) : found;

  const stage = orderStage(order);
  const payment = stage === 'review' || stage === 'closed' || stage === 'refunded' ? stage : order.isPaid ? 'paid' : 'pending';
  const { shipping, discount, code } = orderCharges(order.checkout);
  const refundable = order.isPaid && stage !== 'refunded' && !!order.checkout?.stripeSessionId && order.checkout.amount > 0;
  const mailError = mailErrors.find((code) => code === order.email?.lastError);
  const endpoint = `/api/${storeId}/orders/${order.id}`;
  const money = (value: number) => format.number(value, 'price');
  const dateTime = (date: Date) => format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('orderNumber', { number: orderNumber(order.id) })}
        description={t('placedAt', { date: dateTime(order.createdAt) })}
        badge={<StatusBadge tone={orderTone[stage]}>{t(`stages.${stage}`)}</StatusBadge>}
        back={{ href: `/${storeId}/orders`, label: t('title') }}
      />
      {stage === 'review' && (
        <div className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <div><p className="font-medium">{t('reviewTitle')}</p><p className="mt-1 max-w-prose">{t('reviewHint')}</p></div>
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {order.isPaid && stage !== 'refunded' && order.refundState !== 'PENDING' && (
            <Delivery
              // Start again from the saved values whenever the step changes.
              key={order.fulfillment}
              endpoint={endpoint}
              status={order.fulfillment ?? 'PREPARING'}
              carrier={order.carrier ?? ''}
              trackingCode={order.trackingCode ?? ''}
              times={{
                SHIPPED: order.shippedAt ? dateTime(order.shippedAt) : undefined,
                DELIVERED: order.deliveredAt ? dateTime(order.deliveredAt) : undefined,
              }}
            />
          )}
          <Section title={t('items')}>
            <ul className="-my-3 divide-y">
              {order.orderItems.map((item) => {
                const price = item.unitAmount === null ? item.variant.price : item.unitAmount / 100;
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3">
                    <Thumb src={item.variant.images[0]?.url} />
                    <div className="min-w-0 flex-1 text-sm">
                      <Link href={`/${storeId}/products/${item.variant.productId}`} className="block truncate font-medium hover:underline">
                        {item.productName ?? item.variant.product.name}
                      </Link>
                      <p className="truncate text-muted-foreground">
                        {[item.variant.color.name, item.variant.size.label, item.variant.sku].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <p className="font-medium">{money(price * item.quantity)}</p>
                      <p className="text-muted-foreground">{money(price)} × {item.quantity}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-6 space-y-2 border-t pt-4 text-sm tabular-nums">
              {(shipping > 0 || discount > 0) && (
                <div className="flex justify-between gap-4"><dt>{t('subtotal')}</dt><dd>{money(orderTotal(order) - shipping + discount)}</dd></div>
              )}
              {discount > 0 && (
                <div className="flex justify-between gap-4"><dt>{t('discount', { code: code ?? '' })}</dt><dd>-{money(discount)}</dd></div>
              )}
              {shipping > 0 && <div className="flex justify-between gap-4"><dt>{t('shipping')}</dt><dd>{money(shipping)}</dd></div>}
              <div className="flex justify-between gap-4 text-base font-semibold"><dt>{t('total')}</dt><dd>{money(orderTotal(order))}</dd></div>
            </dl>
          </Section>
        </div>
        <div className="space-y-6">
          <Section title={t('customer')}>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t('customerName')}</dt>
                <dd className="mt-0.5 [overflow-wrap:anywhere]">{order.customerName || t('notProvided')}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('email')}</dt>
                <dd className="mt-0.5 [overflow-wrap:anywhere]">
                  {order.customerEmail ? <a href={`mailto:${order.customerEmail}`} className="hover:underline">{order.customerEmail}</a> : t('notProvided')}
                </dd>
              </div>
              <div><dt className="text-muted-foreground">{t('phone')}</dt><dd className="mt-0.5">{order.phone || t('notProvided')}</dd></div>
              <div><dt className="text-muted-foreground">{t('address')}</dt><dd className="mt-0.5 [overflow-wrap:anywhere]">{order.address || t('notProvided')}</dd></div>
            </dl>
          </Section>
          {order.email && (
            <Section title={t('confirmation')}>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <StatusBadge tone={emailTone[order.email.status]}>{t(`emailStatuses.${order.email.status}`)}</StatusBadge>
                {order.email.status === 'SENT'
                  ? order.email.sentAt && <span className="text-muted-foreground">{dateTime(order.email.sentAt)}</span>
                  : <ResendEmail endpoint={`${endpoint}/email`} />}
              </div>
              {mailError && <p className="mt-3 text-sm text-destructive">{mailT(mailError)}</p>}
            </Section>
          )}
          <Section title={t('payment')}>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-muted-foreground">{t('paymentState')}</dt><dd className="mt-0.5">{t(`paymentHints.${payment}`)}</dd></div>
              {stage === 'pending' && order.checkout && (
                <div><dt className="text-muted-foreground">{t('heldUntil')}</dt><dd className="mt-0.5">{dateTime(order.checkout.expiresAt)}</dd></div>
              )}
              {stage === 'refunded' && order.refundedAt && (
                <div>
                  <dt className="text-muted-foreground">{t('refundedAt')}</dt>
                  <dd className="mt-0.5">{dateTime(order.refundedAt)}{order.restockedAt && <span className="block">{t('restocked')}</span>}</dd>
                </div>
              )}
              {order.checkout?.stripeSessionId && (
                <div><dt className="text-muted-foreground">{t('stripeSession')}</dt><dd className="mt-0.5 break-all font-mono text-xs">{order.checkout.stripeSessionId}</dd></div>
              )}
              <div><dt className="text-muted-foreground">{t('orderId')}</dt><dd className="mt-0.5 break-all font-mono text-xs">{order.id}</dd></div>
            </dl>
            {refundable && (
              <div className="mt-5 border-t pt-4">
                <Refund endpoint={`${endpoint}/refund`} state={order.refundState} amount={money(orderTotal(order))}
                  // Stock that was never taken for this order can't be put back.
                  canRestock={order.checkout?.state === 'PAID'} restockDefault={!order.fulfillment || order.fulfillment === 'PREPARING'} />
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
