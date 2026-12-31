import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Package } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { RevenueChart } from '@/components/revenue-chart';
import { Section } from '@/components/section';
import { StatusBadge, orderTone } from '@/components/status-badge';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { getDashboard } from '@/lib/dashboard';
import { getShopSetup } from '@/lib/shop-setup';
import { requireViewableStore } from '@/lib/store-access';

export default async function DashboardPage({ params }: { params: Promise<{ storeId: string }> }) {
  const store = await requireViewableStore((await params).storeId);
  const [t, orderT, format, data, steps] = await Promise.all([
    getTranslations('overview'),
    getTranslations('orders'),
    getFormatter(),
    getDashboard(store.id),
    // Shops from before publishing existed (no status) are already public.
    getShopSetup(store.id, store.status === null || store.status === 'PUBLISHED'),
  ]);
  const money = (value: number) => format.number(value, 'price');
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  const stats = [
    { label: t('revenue'), value: money(data.revenue), note: t('revenueNote') },
    { label: t('paidOrders'), value: format.number(data.paidCount), note: t('paidOrdersNote') },
    { label: t('stock'), value: format.number(data.stock), note: t('stockNote') },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description', { name: store.name })} />

      {store.status === 'SUSPENDED' && (
        <p role="status" className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />{t('suspended')}
        </p>
      )}
      {data.reviewCount > 0 && (
        <Link href={`/${store.id}/orders?status=review`} className="flex items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm hover:bg-destructive/10">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <span className="font-medium">{t('review', { count: data.reviewCount })}</span>
          <ArrowRight className="ml-auto size-4" />
        </Link>
      )}
      {data.toSendCount > 0 && (
        <Link href={`/${store.id}/orders?status=preparing`} className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm hover:bg-muted">
          <Package className="size-5 shrink-0 text-warning" />
          <span className="font-medium">{t('toSend', { count: data.toSendCount })}</span>
          <ArrowRight className="ml-auto size-4" />
        </Link>
      )}

      {next && (
        <Section title={t('setupTitle')} description={t('setupProgress', { done, total: steps.length })}>
          <ol className="grid gap-x-8 gap-y-1 md:grid-cols-2">
            {steps.map((step) => (
              <li key={step.id} className="flex items-center gap-3 rounded-lg py-2">
                {step.done
                  ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label={t('done')} />
                  : <Circle className="size-5 shrink-0 text-muted-foreground" aria-label={t('todo')} />}
                <div className="min-w-0 flex-1">
                  <p className={step.done ? 'text-sm text-muted-foreground' : 'text-sm font-medium'}>{t(`steps.${step.id}.title`)}</p>
                  {!step.done && <p className="text-sm text-muted-foreground">{t(`steps.${step.id}.hint`)}</p>}
                </div>
                {!step.done && (
                  <Button asChild size="sm" variant={step.id === next.id ? 'default' : 'outline'}>
                    <Link href={step.href}>{t(`steps.${step.id}.action`)}</Link>
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </Section>
      )}

      <dl className="grid divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {stats.map((stat) => (
          <div key={stat.label} className="p-5">
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-3xl font-semibold tracking-tight">{stat.value}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">{stat.note}</dd>
          </div>
        ))}
      </dl>

      <Section title={t('chartTitle')} description={t('chartDescription')}>
        {data.months.some(({ total }) => total > 0)
          ? <RevenueChart data={data.months} />
          : <EmptyState title={t('noRevenue')} description={t('noRevenueHint')} />}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t('recentOrders')} action={<Button asChild size="sm" variant="ghost"><Link href={`/${store.id}/orders`}>{t('viewAll')}</Link></Button>}>
          {data.recentOrders.length === 0 ? <EmptyState title={orderT('emptyTitle')} /> : (
            <ul className="-my-2 divide-y">
              {data.recentOrders.map((order) => (
                <li key={order.id}>
                  <Link href={`/${store.id}/orders/${order.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 hover:bg-muted">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{order.products || '—'}</span>
                      <span className="text-xs text-muted-foreground">{format.dateTime(order.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </span>
                    <StatusBadge tone={orderTone[order.stage]}>{orderT(`stages.${order.stage}`)}</StatusBadge>
                    <span className="text-sm font-medium tabular-nums">{money(order.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={t('lowStock')}>
          {data.lowStock.length === 0 ? <EmptyState title={t('noLowStock')} /> : (
            <ul className="-my-2 divide-y">
              {data.lowStock.map((variant) => (
                <li key={variant.id}>
                  <Link href={`/${store.id}/products/${variant.productId}/variants/${variant.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted">
                    <Thumb src={variant.images[0]?.url} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{variant.product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{variant.color.name} · {variant.size.label}</span>
                    </span>
                    <StatusBadge tone={variant.stock > 0 ? 'warning' : 'danger'}>{t('left', { count: variant.stock })}</StatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
