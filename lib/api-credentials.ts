import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ApiScope } from '@prisma/client';

import prismadb from '@/lib/prismadb';
import { transaction } from '@/lib/transaction';

export const apiScopeLabels = {
  CATALOG_READ: 'catalog:read',
  CHECKOUT_CREATE: 'checkout:create',
} satisfies Record<ApiScope, string>;

const rotationGraceMs = 15 * 60_000;
const hashSecret = (secret: string) => createHash('sha256').update(secret).digest('hex');

export async function hasApiScope(req: Request, storeId: string, scope: ApiScope) {
  const authorization = req.headers.get('authorization') ?? '';
  const match = /^Bearer (ec_([a-f\d]{24})\.[A-Za-z0-9_-]{43})$/i.exec(authorization);
  if (!match || !/^[a-f\d]{24}$/i.test(storeId)) return false;

  const credential = await prismadb.apiCredential.findUnique({
    where: { id: match[2].toLowerCase() },
    select: {
      secretHash: true,
      retiredAt: true,
      grant: { select: { storeId: true, scopes: true, revokedAt: true, expiresAt: true } },
    },
  });
  if (!credential) return false;
  const { grant } = credential;
  const now = Date.now();
  return grant.storeId === storeId.toLowerCase()
    && !grant.revokedAt
    && grant.expiresAt.getTime() > now
    && (!credential.retiredAt || credential.retiredAt.getTime() > now)
    && grant.scopes.includes(scope)
    && /^[a-f\d]{64}$/.test(credential.secretHash)
    && timingSafeEqual(Buffer.from(hashSecret(match[1]), 'hex'), Buffer.from(credential.secretHash, 'hex'));
}

export function listApiGrants(storeId: string) {
  return prismadb.apiGrant.findMany({
    where: { storeId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true, label: true, scopes: true, expiresAt: true, revokedAt: true, version: true,
      credentials: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 2,
        select: { id: true, retiredAt: true } },
    },
  });
}

export async function grantApiAccess(storeId: string, actorId: string, label: string, scopes: ApiScope[], days: number) {
  return prismadb.apiGrant.create({
    data: {
      storeId, label, scopes, expiresAt: new Date(Date.now() + days * 86_400_000),
      events: { create: { actorId, event: 'GRANTED' } },
    },
    select: { id: true },
  });
}

export async function changeApiCredential(storeId: string, grantId: string, actorId: string, expectedVersion: number,
  operation: 'issue' | 'rotate' | 'revoke') {
  const id = randomBytes(12).toString('hex');
  const secret = `ec_${id}.${randomBytes(32).toString('base64url')}`;
  return transaction(async (tx) => {
    const now = new Date();
    const grant = await tx.apiGrant.findUnique({
      where: { id: grantId, storeId },
      select: { revokedAt: true, expiresAt: true, version: true, _count: { select: { credentials: true } } },
    });
    if (!grant || grant.revokedAt || grant.version !== expectedVersion
      || (operation !== 'revoke' && grant.expiresAt <= now)) {
      return { error: 'Quyền đã thay đổi hoặc hết hạn. Hãy tải lại trang.' };
    }
    if ((operation === 'issue' && grant._count.credentials > 0) || (operation === 'rotate' && grant._count.credentials === 0)) {
      return { error: 'Thao tác không phù hợp với trạng thái hiện tại.' };
    }

    const claimed = await tx.apiGrant.updateMany({
      where: { id: grantId, storeId, version: expectedVersion },
      data: { version: { increment: 1 }, ...(operation === 'revoke' ? { revokedAt: now } : {}) },
    });
    if (!claimed.count) return { error: 'Quyền đã thay đổi. Hãy tải lại trang.' };

    if (operation === 'revoke') {
      await tx.apiKeyAudit.create({ data: { grantId, actorId, event: 'REVOKED' } });
      return { message: 'Đã thu hồi toàn bộ key thuộc quyền này.' };
    }
    if (operation === 'rotate') {
      await tx.apiCredential.updateMany({
        where: { grantId, retiredAt: { gt: now } },
        data: { retiredAt: now },
      });
      await tx.apiCredential.updateMany({
        where: { grantId, OR: [{ retiredAt: null }, { retiredAt: { isSet: false } }] },
        data: { retiredAt: new Date(Math.min(now.getTime() + rotationGraceMs, grant.expiresAt.getTime())) },
      });
    }
    await tx.apiCredential.create({ data: { id, grantId, secretHash: hashSecret(secret) } });
    await tx.apiKeyAudit.create({
      data: { grantId, actorId, credentialId: id, event: operation === 'issue' ? 'ISSUED' : 'ROTATED' },
    });
    return { secret, message: operation === 'issue' ? 'Đã phát hành key.' : 'Đã xoay vòng key.' };
  });
}
