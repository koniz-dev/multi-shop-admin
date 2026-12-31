'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { ShoppingCart } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { StatusBadge, orderTone } from '@/components/status-badge';
import { ServerTable } from '@/components/ui/server-table';
import { type OrderStage, orderStages } from '@/lib/order-state';
import type { TableState } from '@/lib/table-query';

interface Row {
  id: string;
  products: string;
  units: number;
  customer: string;
  phone: string;
  address: string;
  total: number;
  stage: OrderStage;
  createdAt: Date;
}

export function OrdersTable({ data, state }: { data: Row[]; state: TableState }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('orders');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      accessorKey: 'id',
      header: t('order'),
      cell: ({ row: { original } }) => (
        <Link href={`/${storeId}/orders/${original.id}`} className="group block">
          <span className="font-mono text-sm font-medium group-hover:underline">#{original.id.slice(-6).toUpperCase()}</span>
          <span className="block max-w-52 truncate text-muted-foreground">{original.products || '—'}</span>
        </Link>
      ),
    },
    {
      accessorKey: 'stage',
      header: common('status'),
      cell: ({ row: { original } }) => <StatusBadge tone={orderTone[original.stage]}>{t(`stages.${original.stage}`)}</StatusBadge>,
    },
    {
      accessorKey: 'phone',
      header: t('customer'),
      cell: ({ row: { original } }) => original.customer || original.phone || original.address ? (
        <span className="block">
          <span className="block max-w-44 truncate">{original.customer || original.phone || '—'}</span>
          <span className="block max-w-44 truncate text-xs text-muted-foreground">{original.address}</span>
        </span>
      ) : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: 'units',
      header: t('units'),
      cell: ({ row: { original } }) => <span className="tabular-nums">{format.number(original.units)}</span>,
    },
    {
      accessorKey: 'total',
      enableSorting: true,
      header: t('total'),
      cell: ({ row: { original } }) => <span className="font-medium tabular-nums">{format.number(original.total, 'price')}</span>,
    },
    {
      accessorKey: 'createdAt',
      enableSorting: true,
      header: t('placed'),
      cell: ({ row: { original } }) => format.dateTime(original.createdAt, { dateStyle: 'medium', timeStyle: 'short' }),
    },
  ], [common, format, storeId, t]);
  return (
    <ServerTable columns={columns} data={data} state={state} searchLabel={t('search')} statusLabel={common('status')}
      statuses={orderStages.map((value) => ({ value, label: t(`stages.${value}`) }))}
      empty={<EmptyState icon={<ShoppingCart />} title={t('emptyTitle')} description={t('emptyHint')} />} />
  );
}
