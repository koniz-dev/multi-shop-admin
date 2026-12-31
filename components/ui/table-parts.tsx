'use client';

import type { ReactNode } from 'react';
import { type Table as TableModel, flexRender } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    className?: string;
  }
}

export function TableToolbar({ search, filter }: {
  search?: { label?: string; value: string; onChange: (value: string) => void };
  filter?: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string; count: number }[] };
}) {
  if (!search && !filter) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b p-3">
      {search && (
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label={search.label}
            placeholder={search.label}
            maxLength={100}
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            className="pl-8"
          />
        </div>
      )}
      {filter && (
        <div role="group" aria-label={filter.label} className="flex flex-wrap gap-1">
          {filter.options.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={filter.value === option.value ? 'secondary' : 'ghost'}
              aria-pressed={filter.value === option.value}
              onClick={() => filter.onChange(option.value)}
            >
              {option.label}
              <span className="text-xs tabular-nums text-muted-foreground">{option.count}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TableGrid<T>({ table, onClear }: { table: TableModel<T>; onClear: () => void }) {
  const t = useTranslations('table');
  const { rows } = table.getRowModel();
  return (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id} className="hover:bg-transparent">
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const content = flexRender(header.column.columnDef.header, header.getContext());
              return (
                <TableHead
                  key={header.id}
                  aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                  className={cn('px-4 text-muted-foreground', header.column.columnDef.meta?.className)}
                >
                  {header.column.getCanSort() ? (
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {content}
                      {sorted === 'asc' ? <ArrowUp className="size-3.5" />
                        : sorted === 'desc' ? <ArrowDown className="size-3.5" />
                        : <ChevronsUpDown className="size-3.5 opacity-50" />}
                    </button>
                  ) : header.column.id === 'actions' ? <span className="sr-only">{t('actions')}</span> : content}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id} className={cn('px-4 py-3', cell.column.columnDef.meta?.className)}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
        {!rows.length && (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={table.getAllColumns().length} className="py-12 text-center">
              <p className="font-medium">{t('noMatch')}</p>
              <Button variant="ghost" size="sm" className="mt-2" onClick={onClear}><X />{t('clear')}</Button>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

/** `page` counts from 0. */
export function TablePager({ page, pageSize, total, onChange }: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}): ReactNode {
  const t = useTranslations('table');
  if (!total) return null;
  const last = Math.ceil(total / pageSize) - 1;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
      <p aria-live="polite" className="tabular-nums">
        {t('range', { from: page * pageSize + 1, to: Math.min((page + 1) * pageSize, total), total })}
      </p>
      {last > 0 && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onChange(page - 1)} disabled={page <= 0}>{t('previous')}</Button>
          <Button variant="outline" size="sm" onClick={() => onChange(page + 1)} disabled={page >= last}>{t('next')}</Button>
        </div>
      )}
    </div>
  );
}
