import type { AccessEmailKind } from '@prisma/client';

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
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ACCESS_EMAIL_FROM;
  const base = process.env.ADMIN_APP_URL;
  const to = kind === 'NEW_REQUEST' ? process.env.ACCESS_REQUEST_RECIPIENT : request.applicantEmail;
  const where = { id: email.id, availableAt: leaseUntil };

  let providerId: string;
  try {
    if (!key || !from || !base || !to) throw new Error('Thiếu cấu hình gửi email.');
    const origin = new URL(base);
    if (origin.protocol !== 'https:' && origin.hostname !== 'localhost') {
      throw new Error('ADMIN_APP_URL phải dùng HTTPS.');
    }

    const newRequest = kind === 'NEW_REQUEST';
    const link = new URL(newRequest ? `/platform/requests/${requestId}` : '/requests', origin);
    const requestType = request.kind === 'SHOP' ? 'mở shop' : 'mở workspace';
    const result = request.status === 'APPROVED' ? 'đã được duyệt' : 'đã bị từ chối';
    const subject = newRequest ? 'Yêu cầu đăng ký ecommerce mới' : 'Kết quả yêu cầu đăng ký ecommerce';
    const text = newRequest
      ? `Yêu cầu ${requestType}: ${request.name}\nNgười đăng ký: ${request.applicantEmail}\n\nXem yêu cầu: ${link.href}`
      : `Yêu cầu ${requestType} “${request.name}” ${result}.${request.decision?.reason ? `\nLý do: ${request.decision.reason}` : ''}\n\nXem kết quả: ${link.href}`;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `access-request/${email.id}`,
      },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Resend trả về HTTP ${response.status}.`);
    const data = await response.json();
    if (typeof data.id !== 'string' || !data.id) throw new Error('Resend không trả về mã email.');
    providerId = data.id;
  } catch (error) {
    await prismadb.accessEmail.updateMany({
      where,
      data: {
        status: 'FAILED',
        lastError: error instanceof Error ? error.message.slice(0, 180) : 'Không gửi được email.',
        availableAt: new Date(Date.now() + 15_000),
      },
    });
    return;
  }

  await prismadb.accessEmail.updateMany({
    where,
    data: { status: 'SENT', providerId, sentAt: new Date(), lastError: null },
  });
}
