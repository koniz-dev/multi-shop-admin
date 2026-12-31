'use client';

import { type ColumnDef, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState, useTransition } from 'react';

import { TableGrid, TablePager, TableToolbar } from '@/components/ui/table-parts';
import type { TableState } from '@/lib/table-query';
import { cn } from '@/lib/utils';

/** A list that the server searches, sorts and pages. The address holds the view, so it can be shared. */
export function ServerTable<T extends { id: string }>({ columns, data, state, statusLabel, statuses, searchLabel, empty }: {
  /** A column can be sorted when it sets `enableSorting: true` and the page accepts its id. */
  columns: ColumnDef<T>[];
  data: T[];
  state: TableState;
  statusLabel: string;
  statuses: { value: string; label: string }[];
  searchLabel: string;
  empty: ReactNode;
}) {
  const t = useTranslations('table');
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(state.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function go(changes: Record<string, string | null>) {
    clearTimeout(timer.current);
    const next = new URLSearchParams(params);
    // Text that is still being typed belongs to the new view too.
    for (const [key, value] of Object.entries({ q: query.trim() || null, page: null, ...changes })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    startTransition(() => router.replace(`?${next}`, { scroll: false }));
  }
  function search(value: string) {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go({ q: value.trim() || null }), 300);
  }

  const table = useReactTable({
    data,
    columns,
    defaultColumn: { enableSorting: false },
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    enableSortingRemoval: false,
    state: { sorting: [{ id: state.sort, desc: state.direction === 'desc' }] },
    onSortingChange: (change) => {
      const [next] = typeof change === 'function' ? change([{ id: state.sort, desc: state.direction === 'desc' }]) : change;
      if (next) go({ sort: `${next.id}.${next.desc ? 'desc' : 'asc'}` });
    },
  });

  if (!state.counts.all) return <div className="rounded-xl border bg-card">{empty}</div>;
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <TableToolbar
        search={{ label: searchLabel, value: query, onChange: search }}
        filter={{
          label: statusLabel,
          value: state.status ?? '',
          onChange: (value) => go({ status: value || null }),
          options: [{ value: '', label: t('all'), count: state.counts.all }, ...statuses.map((option) => ({ ...option, count: state.counts[option.value] ?? 0 }))],
        }}
      />
      <div aria-busy={pending} className={cn('transition-opacity', pending && 'opacity-60')}>
        <TableGrid table={table} onClear={() => { setQuery(''); go({ q: null, status: null }); }} />
      </div>
      <TablePager page={state.page - 1} pageSize={state.pageSize} total={state.total} onChange={(page) => go({ page: page ? String(page + 1) : null })} />
    </div>
  );
}
