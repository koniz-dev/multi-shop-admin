import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { StatusBadge, emailTone, requestTone } from '@/components/status-badge';
import { SubmitButton } from '@/components/submit-button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { objectId } from '@/lib/access-requests';
import { type MailErrorCode, mailErrors } from '@/lib/mailer';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';
import { retryRequestEmail, reviewRequest } from '../actions';

const notices = ['reviewed', 'already-reviewed', 'workspace-changed', 'invalid', 'retry', 'email-error', 'error'] as const;

export default async function RequestDetail({ params, searchParams }: {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  await requirePlatformAdmin();
  const [{ requestId }, { notice }, t, mailT, format] = await Promise.all([
    params, searchParams, getTranslations('platform'), getTranslations('mail.errors'), getFormatter(),
  ]);
  if (!objectId.safeParse(requestId).success) notFound();

  const request = await prismadb.accessRequest.findUnique({
    where: { id: requestId },
    include: { decision: true, emails: { orderBy: { kind: 'asc' } } },
  });
  if (!request) notFound();
  const workspace = request.targetWorkspaceId
    ? await prismadb.workspace.findUnique({ where: { id: request.targetWorkspaceId }, select: { name: true } })
    : null;
  const message = notices.find((item) => item === notice);
  const dateTime = (date: Date) => format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' });
  const facts = [
    [t('kind'), t(`kinds.${request.kind}`)],
    [t('applicant'), request.applicantEmail],
    ...(request.kind === 'SHOP' ? [[
      t('workspace'),
      request.targetWorkspaceId ? workspace?.name ?? t('missingWorkspace') : t('newWorkspace', { name: request.workspaceName ?? '' }),
    ]] : []),
    [t('sentAt'), dateTime(request.createdAt)],
    ...(request.decision ? [
      [t('decidedAt'), dateTime(request.decision.createdAt)],
      [t('reviewer'), request.decision.reviewerId],
      ...(request.decision.reason ? [[t('reason'), request.decision.reason]] : []),
    ] : []),
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={request.name} back={{ href: '/platform', label: t('requests') }}
        badge={<StatusBadge tone={requestTone[request.status]}>{t(`statuses.${request.status}`)}</StatusBadge>} />
      {message && (
        <p role="status" className={`rounded-xl border p-4 text-sm ${message === 'reviewed' ? 'border-success/40 bg-success/5' : 'border-warning/50 bg-warning/5'}`}>
          {t(`notices.${message}`)}
        </p>
      )}
      <Section title={t('requestInfo')}>
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          {facts.map(([term, value]) => (
            <div key={term} className="min-w-0"><dt className="text-muted-foreground">{term}</dt><dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{value}</dd></div>
          ))}
        </dl>
        {request.createdStoreId && (
          <Link href={`/platform/shops/${request.createdStoreId}`} className="mt-5 inline-block text-sm font-medium text-primary hover:underline">{t('openShop')}</Link>
        )}
      </Section>
      {request.status === 'PENDING' && (
        <Section title={t('decision')} description={t('decisionHint')}>
          <form action={reviewRequest.bind(null, request.id)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reason">{t('reasonOptional')}</Label>
              <Textarea id="reason" name="reason" maxLength={500} rows={3} />
            </div>
            <div className="flex flex-wrap gap-2">
              <SubmitButton name="status" value="APPROVED">{t('approve')}</SubmitButton>
              <SubmitButton name="status" value="REJECTED" variant="outline">{t('reject')}</SubmitButton>
            </div>
          </form>
        </Section>
      )}
      {request.emails.length > 0 && (
        <Section title={t('emails')}>
          <ul className="-my-3 divide-y">
            {request.emails.map((email) => (
              <li key={email.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="font-medium">{t(`emailKinds.${email.kind}`)}</p>
                  <p className="text-muted-foreground">{t('attempts', { count: email.attempts })}</p>
                  {email.lastError && <p className="mt-1 text-destructive">{mailErrors.some((code) => code === email.lastError) ? mailT(email.lastError as MailErrorCode) : email.lastError}</p>}
                </div>
                <StatusBadge tone={emailTone[email.status]}>{t(`emailStatuses.${email.status}`)}</StatusBadge>
                {email.status !== 'SENT' && (
                  <form action={retryRequestEmail.bind(null, request.id, email.kind)}>
                    <SubmitButton variant="outline" size="sm">{t('resend')}</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
