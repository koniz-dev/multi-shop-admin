import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Clock, Inbox } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { SimpleHeader } from '@/components/simple-header';
import { StatusBadge, requestTone } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { listOwnedWorkspaces } from '@/lib/access-requests';
import { isDemoUser } from '@/lib/demo';
import prismadb from '@/lib/prismadb';
import { manageableStores } from '@/lib/store-access';
import { RequestForm } from './request-form';

const notices = ['submitted', 'pending', 'slow-down', 'workspace-required', 'verify-email', 'invalid', 'error'] as const;

export async function generateMetadata() {
  return { title: (await getTranslations('requests'))('title') };
}

export default async function RequestsPage({ searchParams }: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  if (await isDemoUser(userId)) redirect('/');

  const [t, format, { notice }, workspaces, store, requests] = await Promise.all([
    getTranslations('requests'),
    getFormatter(),
    searchParams,
    listOwnedWorkspaces(userId),
    prismadb.store.findFirst({ where: manageableStores(userId), select: { id: true } }),
    prismadb.accessRequest.findMany({
      where: { applicantId: userId },
      include: { decision: { select: { reason: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 20,
    }),
  ]);
  const pending = requests.find((request) => request.status === 'PENDING');
  const message = notices.find((item) => item === notice);
  const good = message === 'submitted';

  return (
    <>
      <SimpleHeader />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <PageHeader title={t('title')} description={t('description')}>
          {store && <Button asChild variant="outline"><Link href={`/${store.id}`}>{t('toDashboard')}<ArrowRight /></Link></Button>}
        </PageHeader>
        {message && (
          <p role="status" className={`rounded-xl border p-4 text-sm ${good ? 'border-success/40 bg-success/5' : 'border-warning/50 bg-warning/5'}`}>
            {t(`notices.${message}`)}
          </p>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {pending ? (
            <Section>
              <EmptyState icon={<Clock />} title={t('waitingTitle', { name: pending.name })}
                description={t('waitingHint', { date: format.dateTime(pending.createdAt, { dateStyle: 'medium', timeStyle: 'short' }) })} />
            </Section>
          ) : <Section title={t('formTitle')}><RequestForm workspaces={workspaces.map(({ id, name }) => ({ id, name }))} /></Section>}
          <Section title={t('history')}>
            {requests.length === 0 ? <EmptyState icon={<Inbox />} title={t('emptyTitle')} description={t('emptyHint')} /> : (
              <ul className="-my-3 divide-y">
                {requests.map((request) => (
                  <li key={request.id} className="space-y-1.5 py-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 font-medium [overflow-wrap:anywhere]">{request.name}</p>
                      <StatusBadge tone={requestTone[request.status]}>{t(`statuses.${request.status}`)}</StatusBadge>
                    </div>
                    <p className="text-muted-foreground">{t(`kinds.${request.kind}`)} · {format.dateTime(request.createdAt, { dateStyle: 'medium' })}</p>
                    {request.decision?.reason && <p className="[overflow-wrap:anywhere]">{t('reason', { reason: request.decision.reason })}</p>}
                    {request.status === 'APPROVED' && request.createdStoreId && (
                      <Link href={`/${request.createdStoreId}`} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                        {t('manage')}<ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </main>
    </>
  );
}
