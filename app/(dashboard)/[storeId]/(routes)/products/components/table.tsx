'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Package, Star } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { StatusBadge, productTone } from '@/components/status-badge';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { ServerTable } from '@/components/ui/server-table';
import type { TableState } from '@/lib/table-query';

interface Row {
  id: string;
  name: string;
  status: 'draft' | 'active' | 'archived';
  isFeatured: boolean;
  category: string;
  imageUrl: string | null;
  variants: number;
  stock: number;
  minPrice: number | null;
  maxPrice: number | null;
  createdAt: Date;
}

export function ProductsTable({ data, state }: { data: Row[]; state: TableState }) {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations('products');
  const common = useTranslations('common');
  const format = useFormatter();
  const columns = useMemo<ColumnDef<Row>[]>(() => {
    const money = (value: number) => format.number(value, 'price');
    return [
      {
        accessorKey: 'name',
        enableSorting: true,
        header: t('name'),
        cell: ({ row: { original } }) => (
          <Link href={`/${storeId}/products/${original.id}`} className="group flex items-center gap-3">
            <Thumb src={original.imageUrl} />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-medium group-hover:underline">
                <span className="max-w-72 truncate">{original.name}</span>
                {original.isFeatured && <Star role="img" className="size-3.5 shrink-0 fill-current text-warning" aria-label={t('featured')} />}
              </span>
              <span className="text-xs text-muted-foreground">{original.category}</span>
            </span>
          </Link>
        ),
      },
      {
        accessorKey: 'status',
        enableSorting: true,
        header: common('status'),
        cell: ({ row: { original } }) => <StatusBadge tone={productTone[original.status]}>{t(`statuses.${original.status}`)}</StatusBadge>,
      },
      {
        accessorKey: 'minPrice',
        header: t('price'),
        cell: ({ row: { original: { minPrice, maxPrice } } }) => minPrice === null || maxPrice === null
          ? <span className="text-muted-foreground">—</span>
          : <span className="tabular-nums">{minPrice === maxPrice ? money(minPrice) : `${money(minPrice)} – ${money(maxPrice)}`}</span>,
      },
      {
        accessorKey: 'stock',
        header: t('stock'),
        cell: ({ row: { original } }) => original.variants === 0
          ? <span className="text-warning">{t('noVariants')}</span>
          : (
            <span className="tabular-nums">
              <span className={original.stock === 0 ? 'font-medium text-destructive' : undefined}>
                {original.stock === 0 ? t('soldOut') : format.number(original.stock)}
              </span>
              <span className="text-muted-foreground"> · {t('variantCount', { count: original.variants })}</span>
            </span>
          ),
      },
      {
        accessorKey: 'createdAt',
        enableSorting: true,
        header: common('created'),
        cell: ({ row: { original } }) => format.dateTime(original.createdAt, { dateStyle: 'medium' }),
      },
      {
        id: 'actions',
        meta: { className: 'w-0 text-right' },
        cell: ({ row: { original } }) => (
          <RowActions id={original.id} name={original.name} editHref={`/${storeId}/products/${original.id}`}
            endpoint={`/api/${storeId}/products/${original.id}`} inUse={t('inUse')} />
        ),
      },
    ];
  }, [common, format, storeId, t]);
  return (
    <ServerTable columns={columns} data={data} state={state} searchLabel={t('search')} statusLabel={common('status')}
      statuses={(['active', 'draft', 'archived'] as const).map((value) => ({ value, label: t(`statuses.${value}`) }))} empty={
      <EmptyState icon={<Package />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`/${storeId}/products/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
