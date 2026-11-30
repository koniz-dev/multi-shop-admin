import type { AccessEmailKind } from '@prisma/client';
import nodemailer from 'nodemailer';

import prismadb from '@/lib/prismadb';

class AccessEmailError extends Error {}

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
  const gmail = process.env.GMAIL_ADDRESS?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  const base = process.env.ADMIN_APP_URL;
  const where = { id: email.id, availableAt: leaseUntil };

  let providerId: string;
  try {
    if (!gmail || !/^[a-z\d._%+-]+@(?:gmail|googlemail)\.com$/i.test(gmail) || !password) {
      throw new AccessEmailError('Điền địa chỉ Gmail và App Password để gửi email.');
    }
    const origin = base && URL.canParse(base) ? new URL(base) : null;
    if (!origin || (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === 'localhost'))) {
      throw new AccessEmailError('ADMIN_APP_URL phải dùng HTTPS hoặc HTTP localhost.');
    }

    const newRequest = kind === 'NEW_REQUEST';
    const link = new URL(newRequest ? `/platform/requests/${requestId}` : '/requests', origin);
    const requestType = request.kind === 'SHOP' ? 'mở shop' : 'mở workspace';
    const result = request.status === 'APPROVED' ? 'đã được duyệt' : 'đã bị từ chối';
    const subject = newRequest ? 'Yêu cầu đăng ký ecommerce mới' : 'Kết quả yêu cầu đăng ký ecommerce';
    const text = newRequest
      ? `Yêu cầu ${requestType}: ${request.name}\nNgười đăng ký: ${request.applicantEmail}\n\nXem yêu cầu: ${link.href}`
      : `Yêu cầu ${requestType} “${request.name}” ${result}.${request.decision?.reason ? `\nLý do: ${request.decision.reason}` : ''}\n\nXem kết quả: ${link.href}`;

    const smtp = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: gmail, pass: password },
      dnsTimeout: 5_000,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });
    const sent = await smtp.sendMail({
      from: { name: 'Ecommerce', address: gmail },
      to: { name: '', address: newRequest ? gmail : request.applicantEmail },
      subject,
      text,
      messageId: `<access-request.${email.id}@${gmail.split('@')[1]}>`,
    });
    if (sent.accepted.length === 0) throw new AccessEmailError('Gmail không chấp nhận người nhận.');
    providerId = sent.messageId;
  } catch (error) {
    let lastError = 'Không gửi được email qua Gmail SMTP. Hãy thử lại.';
    if (error instanceof AccessEmailError) {
      lastError = error.message;
    } else if (error && typeof error === 'object' && 'code' in error && error.code === 'EAUTH') {
      lastError = 'Gmail từ chối đăng nhập. Kiểm tra địa chỉ Gmail và App Password.';
    }
    await prismadb.accessEmail.updateMany({
      where,
      data: {
        status: 'FAILED',
        lastError,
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
