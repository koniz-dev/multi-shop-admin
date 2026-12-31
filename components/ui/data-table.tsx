'use client';

import { type ReactNode, useDeferredValue, useMemo, useState } from 'react';
import {
  type ColumnDef,
  type SortingState,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';

import { TableGrid, TablePager, TableToolbar } from '@/components/ui/table-parts';
import { normalizeText } from '@/lib/search';

/** For short lists that are already in the browser. Long ones use ServerTable. */
export function DataTable<T extends { id: string }>({ columns, data, searchText, searchLabel, empty }: {
  columns: ColumnDef<T>[];
  data: T[];
  searchText?: (row: T) => string;
  searchLabel?: string;
  empty: ReactNode;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [query, setQuery] = useState('');
  const needle = useDeferredValue(normalizeText(query));
  const rows = useMemo(
    () => data.filter((row) => !needle || normalizeText(searchText?.(row) ?? '').includes(needle)),
    [data, needle, searchText],
  );
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    state: { sorting },
    initialState: { pagination: { pageSize: 20 } },
  });

  if (!data.length) return <div className="rounded-xl border bg-card">{empty}</div>;

  const { pageIndex, pageSize } = table.getState().pagination;
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <TableToolbar search={searchText && {
        label: searchLabel, value: query, onChange: (value) => { setQuery(value); table.setPageIndex(0); },
      }} />
      <TableGrid table={table} onClear={() => setQuery('')} />
      <TablePager page={pageIndex} pageSize={pageSize} total={rows.length} onChange={table.setPageIndex} />
    </div>
  );
}
