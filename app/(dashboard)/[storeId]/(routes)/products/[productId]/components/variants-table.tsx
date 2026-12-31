'use client';

import type { ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { CopyPlus, Layers } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { RowActions } from '@/components/row-actions';
import { StatusBadge, variantTone } from '@/components/status-badge';
import { Swatch } from '@/components/swatch';
import { Thumb } from '@/components/thumb';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';

interface Row {
  id: string;
  sku: string | null;
  price: number;
  stock: number;
  size: string;
  color: string;
  colorValue: string;
  status: 'active' | 'disabled' | 'discontinued';
  imageUrl: string | null;
}

export function VariantsTable({ data }: { data: Row[] }) {
  const { storeId, productId } = useParams<{ storeId: string; productId: string }>();
  const t = useTranslations('variants');
  const common = useTranslations('common');
  const format = useFormatter();
  const base = `/${storeId}/products/${productId}/variants`;
  const columns = useMemo<ColumnDef<Row>[]>(() => [
    {
      id: 'option',
      accessorFn: (row) => `${row.color} ${row.size}`,
      header: t('option'),
      cell: ({ row: { original } }) => (
        <Link href={`${base}/${original.id}`} className="flex items-center gap-3 font-medium hover:underline">
          <Thumb src={original.imageUrl} />
          <span className="flex items-center gap-2"><Swatch value={original.colorValue} />{original.color} · {original.size}</span>
        </Link>
      ),
    },
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row: { original } }) => original.sku ? <code>{original.sku}</code> : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: 'price',
      header: t('price'),
      cell: ({ row: { original } }) => <span className="tabular-nums">{format.number(original.price, 'price')}</span>,
    },
    {
      accessorKey: 'stock',
      header: t('stock'),
      cell: ({ row: { original } }) => original.stock > 0
        ? <span className="tabular-nums">{format.number(original.stock)}</span>
        : <span className="font-medium text-destructive">{t('soldOut')}</span>,
    },
    {
      accessorKey: 'status',
      header: common('status'),
      cell: ({ row: { original } }) => <StatusBadge tone={variantTone[original.status]}>{t(`statuses.${original.status}`)}</StatusBadge>,
    },
    {
      id: 'actions',
      meta: { className: 'w-0 text-right' },
      cell: ({ row: { original } }) => (
        <RowActions id={original.id} name={`${original.color} · ${original.size}`} editHref={`${base}/${original.id}`}
          endpoint={`/api${base}/${original.id}`} inUse={t('inUse')}>
          <DropdownMenuItem asChild><Link href={`${base}/new?from=${original.id}`}><CopyPlus />{t('duplicate')}</Link></DropdownMenuItem>
        </RowActions>
      ),
    },
  ], [base, common, format, t]);
  return (
    <DataTable columns={columns} data={data} empty={
      <EmptyState icon={<Layers />} title={t('emptyTitle')} description={t('emptyHint')}>
        <Button asChild><Link href={`${base}/new`}>{t('add')}</Link></Button>
      </EmptyState>
    } />
  );
}
