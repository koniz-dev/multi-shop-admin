export const pageSize = 20;

export type TableParams = Promise<Record<'q' | 'status' | 'sort' | 'page', string | string[] | undefined>>;

/** What the address asks a list for. Unknown values fall back to the plain list. */
export async function readTable<S extends string, O extends string>(
  searchParams: TableParams, statuses: readonly S[], sorts: readonly O[], defaultSort: O,
) {
  const { q, status, sort, page } = await searchParams;
  const [column, direction] = typeof sort === 'string' ? sort.split('.') : [];
  return {
    q: typeof q === 'string' ? q.slice(0, 100) : '',
    status: statuses.find((value) => value === status) ?? null,
    sort: sorts.find((value) => value === column) ?? defaultSort,
    direction: direction === 'asc' ? 'asc' as const : 'desc' as const,
    page: Math.max(Number.parseInt(String(page), 10) || 1, 1),
  };
}

/** Keeps an old link to page 9 working after the list has become shorter. */
export const lastPage = (page: number, total: number) => Math.min(page, Math.max(Math.ceil(total / pageSize), 1));

export interface TableState {
  q: string;
  status: string | null;
  sort: string;
  direction: 'asc' | 'desc';
  page: number;
  pageSize: number;
  /** Rows that match the search and status. */
  total: number;
  /** All rows, and rows per status, without the search. */
  counts: Record<string, number> & { all: number };
}
