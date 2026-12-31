import type { AccessEmailKind } from '@prisma/client';

import { escapeHtml, mailErrorCode, mailLanguage, mailLink, mailPage, sendMail } from '@/lib/mailer';
import prismadb from '@/lib/prismadb';

export async function sendAccessEmail(requestId: string, kind: AccessEmailKind) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 60_000);
  const claim = await prismadb.accessEmail.updateMany({
    where: {
      requestId,
      kind,
      status: { not: 'SENT' },
      availableAt: { lte: now },
    },
    data: { attempts: { increment: 1 }, availableAt: leaseUntil },
  });
  if (!claim.count) return;

  const email = await prismadb.accessEmail.findUnique({
    where: { requestId_kind: { requestId, kind }, availableAt: leaseUntil },
    include: { request: { include: { decision: true } } },
  });
  if (!email) return;

  const { request } = email;
  const where = { id: email.id, availableAt: leaseUntil };
  let providerId: string;
  try {
    const newRequest = kind === 'NEW_REQUEST';
    // The administrator's language is not known here, so their notice uses the default one.
    const { locale, t } = mailLanguage(newRequest ? null : request.locale);
    const values = { kind: request.kind, name: request.name };
    const lines = newRequest
      ? [t('request.intro', values), t('request.applicant', { email: request.applicantEmail })]
      : [
          t(request.status === 'APPROVED' ? 'decision.approved' : 'decision.rejected', values),
          ...(request.decision?.reason ? [t('decision.reason', { reason: request.decision.reason })] : []),
        ];
    const action = {
      href: mailLink(newRequest ? `/platform/requests/${requestId}` : '/requests'),
      label: t(newRequest ? 'request.action' : 'decision.action'),
    };
    providerId = await sendMail({
      to: newRequest ? undefined : request.applicantEmail,
      fromName: t('sender'),
      messageId: `access-request.${email.id}`,
      subject: newRequest ? t('request.subject', values) : t('decision.subject', values),
      text: [...lines, '', `${action.label}: ${action.href}`].join('\n'),
      html: mailPage({
        locale,
        heading: t(newRequest ? 'request.heading' : 'decision.heading'),
        body: lines.map((line) => `<p style="margin:0 0 12px;white-space:pre-line">${escapeHtml(line)}</p>`).join(''),
        action,
        footer: t(newRequest ? 'request.footer' : 'decision.footer'),
      }),
    });
  } catch (error) {
    await prismadb.accessEmail.updateMany({
      where,
      data: { status: 'FAILED', lastError: mailErrorCode(error), availableAt: new Date(Date.now() + 15_000) },
    });
    return;
  }

  await prismadb.accessEmail.updateMany({
    where,
    data: { status: 'SENT', providerId, sentAt: new Date(), lastError: null },
  });
}
