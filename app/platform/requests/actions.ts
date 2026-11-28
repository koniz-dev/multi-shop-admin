'use server';

import { AccessEmailKind } from '@prisma/client';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { sendAccessEmail } from '@/lib/access-email';
import { decideAccessRequest, objectId } from '@/lib/access-requests';
import { requirePlatformAdmin } from '@/lib/platform-access';

export async function reviewRequest(requestId: string, formData: FormData) {
  const reviewerId = await requirePlatformAdmin();
  if (!objectId.safeParse(requestId).success) redirect('/platform');

  const input = z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
    reason: z.string().trim().max(500),
  }).safeParse({ status: formData.get('status'), reason: formData.get('reason') ?? '' });
  const detail = `/platform/requests/${requestId}`;
  if (!input.success) redirect(`${detail}?notice=invalid`);

  let notice: string;
  try {
    notice = await decideAccessRequest(requestId, reviewerId, input.data.status, input.data.reason || undefined);
    if (notice === 'reviewed') {
      await sendAccessEmail(requestId, 'DECISION').catch((error) => {
        console.error('[ACCESS_DECISION_EMAIL]', error);
      });
    }
  } catch (error) {
    console.error('[ACCESS_REQUEST_REVIEW]', error);
    notice = 'error';
  }
  redirect(`${detail}?notice=${notice}`);
}

export async function retryRequestEmail(requestId: string, kind: AccessEmailKind) {
  await requirePlatformAdmin();
  if (!objectId.safeParse(requestId).success || !z.nativeEnum(AccessEmailKind).safeParse(kind).success) {
    redirect('/platform');
  }

  const detail = `/platform/requests/${requestId}`;
  let notice = 'retry';
  try {
    await sendAccessEmail(requestId, kind);
  } catch (error) {
    console.error('[ACCESS_EMAIL_RETRY]', error);
    notice = 'email-error';
  }
  redirect(`${detail}?notice=${notice}`);
}
