'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { FolderTree } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';

interface Row { id: string; name: string; banner: string; imageUrl: string; products: number; createdAt: Date }

const searchText = (row: Row) => row.name;

export function CategoriesTable({ data }: { data: Row[] }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('categories');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      accessorKey: 'name',
      header: t('name'),
      cell: ({ row: { original } }) => <Link href={`/${storeId}/categories/${original.id}`} className="font-medium hover:underline">{original.name}</Link>,
    },
    {
      accessorKey: 'products',
      header: t('products'),
      cell: ({ row: { original } }) => <span className="tabular-nums">{format.number(original.products)}</span>,
    },
    {
      accessorKey: 'banner',
      header: t('banner'),
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-3"><Thumb src={original.imageUrl} wide /><span className="max-w-52 truncate text-muted-foreground">{original.banner}</span></span>
      ),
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
        <RowActions id={original.id} name={original.name} editHref={`/${storeId}/categories/${original.id}`}
          endpoint={`/api/${storeId}/categories/${original.id}`} inUse={t('inUse')} />
      ),
    },
  ], [common, format, storeId, t]);
  return (
    <DataTable columns={columns} data={data} searchText={searchText} searchLabel={t('search')} empty={
      <EmptyState icon={<FolderTree />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/categories/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
