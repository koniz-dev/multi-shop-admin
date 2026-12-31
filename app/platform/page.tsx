import Link from 'next/link';
import { Inbox } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';
import { cn } from '@/lib/utils';

const filters = { pending: 'PENDING', approved: 'APPROVED', rejected: 'REJECTED' } as const;
type Filter = keyof typeof filters;
const pageSize = 25;

export default async function PlatformPage({ searchParams }: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const filter = params.status && Object.hasOwn(filters, params.status) ? params.status as Filter : 'pending';
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10_000 ? requestedPage : 1;
  const [t, format, requests, counts] = await Promise.all([
    getTranslations('platform'),
    getFormatter(),
    prismadb.accessRequest.findMany({
      where: { status: filters[filter] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
      select: { id: true, kind: true, name: true, applicantEmail: true, createdAt: true },
    }),
    Promise.all(Object.values(filters).map((status) => prismadb.accessRequest.count({ where: { status } }))),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t('requests')} description={t('requestsHint')} />
      <nav aria-label={t('filterLabel')} className="flex gap-1 overflow-x-auto border-b">
        {(Object.keys(filters) as Filter[]).map((key, index) => (
          <Link key={key} href={`/platform?status=${key}`} aria-current={key === filter ? 'page' : undefined}
            className={cn('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm', key === filter
              ? 'border-primary font-medium' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {t(`statuses.${filters[key]}`)} <span className="tabular-nums text-muted-foreground">{format.number(counts[index])}</span>
          </Link>
        ))}
      </nav>
      <div className="overflow-hidden rounded-xl border bg-card">
        {requests.length === 0 ? <EmptyState icon={<Inbox />} title={t(`emptyRequests.${filter}`)} /> : (
          <ul className="divide-y">
            {requests.slice(0, pageSize).map((request) => (
              <li key={request.id}>
                <Link href={`/platform/requests/${request.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 hover:bg-muted">
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block font-medium [overflow-wrap:anywhere]">{request.name}</span>
                    <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">{request.applicantEmail}</span>
                  </span>
                  <span className="text-sm">{t(`kinds.${request.kind}`)}</span>
                  <span className="text-sm text-muted-foreground">{format.dateTime(request.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {(page > 1 || requests.length > pageSize) && (
        <nav aria-label={t('pagination')} className="flex justify-end gap-2">
          {page > 1 && <Button asChild variant="outline" size="sm"><Link href={`/platform?status=${filter}&page=${page - 1}`}>{t('previous')}</Link></Button>}
          {requests.length > pageSize && page < 10_000 && (
            <Button asChild variant="outline" size="sm"><Link href={`/platform?status=${filter}&page=${page + 1}`}>{t('next')}</Link></Button>
          )}
        </nav>
      )}
    </div>
  );
}
