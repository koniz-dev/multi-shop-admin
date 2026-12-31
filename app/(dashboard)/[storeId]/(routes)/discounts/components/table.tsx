'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { TicketPercent } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { StatusBadge, discountTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import type { DiscountStatus } from '@/lib/discounts';

interface Row {
  id: string;
  code: string;
  kind: 'PERCENT' | 'AMOUNT';
  value: number;
  minSubtotal: number | null;
  used: number;
  maxUses: number | null;
  expiresAt: Date | null;
  status: DiscountStatus;
}

const searchText = (row: Row) => row.code;

export function DiscountsTable({ data }: { data: Row[] }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('discounts');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => {
    const money = (cents: number) => format.number(cents / 100, 'price');
    return [
      {
        accessorKey: 'code',
        header: t('code'),
        cell: ({ row: { original } }) => (
          <Link href={`/${storeId}/discounts/${original.id}`} className="group block">
            <span className="font-mono font-medium group-hover:underline">{original.code}</span>
            {original.minSubtotal !== null && (
              <span className="block text-xs text-muted-foreground">{t('from', { amount: money(original.minSubtotal) })}</span>
            )}
          </Link>
        ),
      },
      {
        accessorKey: 'status',
        header: common('status'),
        cell: ({ row: { original } }) => <StatusBadge tone={discountTone[original.status]}>{t(`statuses.${original.status}`)}</StatusBadge>,
      },
      {
        accessorKey: 'value',
        enableSorting: false,
        header: t('value'),
        cell: ({ row: { original } }) => (
          <span className="tabular-nums">
            {original.kind === 'PERCENT' ? format.number(original.value / 100, { style: 'percent' }) : money(original.value)}
          </span>
        ),
      },
      {
        accessorKey: 'used',
        header: t('used'),
        cell: ({ row: { original } }) => (
          <span className="tabular-nums">
            {original.maxUses === null ? format.number(original.used) : t('usedOf', { used: original.used, max: original.maxUses })}
          </span>
        ),
      },
      {
        accessorKey: 'expiresAt',
        header: t('expires'),
        cell: ({ row: { original } }) => original.expiresAt
          ? format.dateTime(original.expiresAt, { dateStyle: 'medium' })
          : <span className="text-muted-foreground">{t('never')}</span>,
      },
      {
        id: 'actions',
        meta: { className: 'w-0 text-right' },
        cell: ({ row: { original } }) => (
          <RowActions id={original.id} name={original.code} editHref={`/${storeId}/discounts/${original.id}`}
            endpoint={`/api/${storeId}/discounts/${original.id}`} inUse="" />
        ),
      },
    ];
  }, [common, format, storeId, t]);
  return (
    <DataTable columns={columns} data={data} searchText={searchText} searchLabel={t('search')} empty={
      <EmptyState icon={<TicketPercent />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/discounts/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
