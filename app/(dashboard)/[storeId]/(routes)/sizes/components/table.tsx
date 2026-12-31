'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Ruler } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';

interface Row { id: string; label: string; guideImageUrl: string | null; variants: number; createdAt: Date }

const searchText = (row: Row) => row.label;

export function SizesTable({ data }: { data: Row[] }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('sizes');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      accessorKey: 'label',
      header: t('label'),
      cell: ({ row: { original } }) => <Link href={`/${storeId}/sizes/${original.id}`} className="font-medium hover:underline">{original.label}</Link>,
    },
    {
      accessorKey: 'variants',
      header: common('usedByVariants'),
      cell: ({ row: { original } }) => <span className="tabular-nums">{format.number(original.variants)}</span>,
    },
    {
      id: 'guide',
      header: t('guide'),
      enableSorting: false,
      cell: ({ row: { original } }) => original.guideImageUrl
        ? <Thumb src={original.guideImageUrl} />
        : <span className="text-muted-foreground">{t('noGuide')}</span>,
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
        <RowActions id={original.id} name={original.label} editHref={`/${storeId}/sizes/${original.id}`}
          endpoint={`/api/${storeId}/sizes/${original.id}`} inUse={t('inUse')} />
      ),
    },
  ], [common, format, storeId, t]);
  return (
    <DataTable columns={columns} data={data} searchText={searchText} searchLabel={t('search')} empty={
      <EmptyState icon={<Ruler />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/sizes/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
