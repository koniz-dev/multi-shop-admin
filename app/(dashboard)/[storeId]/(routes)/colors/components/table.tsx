'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Palette } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { Swatch } from '@/components/swatch';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';

interface Row { id: string; name: string; value: string; variants: number; createdAt: Date }

const searchText = (row: Row) => `${row.name} ${row.value}`;

export function ColorsTable({ data }: { data: Row[] }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('colors');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      accessorKey: 'name',
      header: t('name'),
      cell: ({ row: { original } }) => (
        <Link href={`/${storeId}/colors/${original.id}`} className="flex items-center gap-3 font-medium hover:underline">
          <Swatch value={original.value} className="size-6" />{original.name}
        </Link>
      ),
    },
    {
      accessorKey: 'value',
      header: t('value'),
      enableSorting: false,
      cell: ({ row: { original } }) => <code className="text-muted-foreground">{original.value}</code>,
    },
    {
      accessorKey: 'variants',
      header: common('usedByVariants'),
      cell: ({ row: { original } }) => <span className="tabular-nums">{format.number(original.variants)}</span>,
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
        <RowActions id={original.id} name={original.name} editHref={`/${storeId}/colors/${original.id}`}
          endpoint={`/api/${storeId}/colors/${original.id}`} inUse={t('inUse')} />
      ),
    },
  ], [common, format, storeId, t]);
  return (
    <DataTable columns={columns} data={data} searchText={searchText} searchLabel={t('search')} empty={
      <EmptyState icon={<Palette />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/colors/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
