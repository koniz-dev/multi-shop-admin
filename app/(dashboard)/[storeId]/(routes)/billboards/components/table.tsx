'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Images } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';

interface Row { id: string; label: string; imageUrl: string; usedBy: string[]; createdAt: Date }

const searchText = (row: Row) => row.label;

export function BillboardsTable({ data }: { data: Row[] }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('billboards');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      accessorKey: 'label',
      header: t('label'),
      cell: ({ row: { original } }) => (
        <Link href={`/${storeId}/billboards/${original.id}`} className="flex items-center gap-3 font-medium hover:underline">
          <Thumb src={original.imageUrl} wide /><span className="max-w-72 truncate">{original.label}</span>
        </Link>
      ),
    },
    {
      id: 'usedBy',
      header: t('usedBy'),
      enableSorting: false,
      cell: ({ row: { original } }) => original.usedBy.length
        ? <span className="block max-w-64 truncate">{original.usedBy.join(', ')}</span>
        : <span className="text-muted-foreground">{t('unused')}</span>,
    },
    {
      accessorKey: 'createdAt',
      header: common('created'),
      cell: ({ row: { original } }) => format.dateTime(original.createdAt, { dateStyle: 'medium' }),
    },
    {
      id: 'actions',
      meta: { className: 'w-0 text-right' },
      cell: ({ row: { original } }) => (
        <RowActions id={original.id} name={original.label} editHref={`/${storeId}/billboards/${original.id}`}
          endpoint={`/api/${storeId}/billboards/${original.id}`} inUse={t('inUse')} />
      ),
    },
  ], [common, format, storeId, t]);
  return (
    <DataTable columns={columns} data={data} searchText={searchText} searchLabel={t('search')} empty={
      <EmptyState icon={<Images />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/billboards/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
