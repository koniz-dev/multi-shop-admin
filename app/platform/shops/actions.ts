'use server';

import { revalidatePath } from 'next/cache';

import { grantApiAccess } from '@/lib/api-credentials';
import { apiKeyId, grantInput, manageApiKey, refreshApiKeyPages, type ApiKeyActionState } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

export type ShopStatusState = { error?: 'invalidShop' | 'missingShop' | 'stale' | 'failed' };

export async function createGrant(storeId: string, _state: ApiKeyActionState, form: FormData): Promise<ApiKeyActionState> {
  const actorId = await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'invalidShop' };
  const input = grantInput.safeParse({ label: form.get('label'), scopes: form.getAll('scopes'), days: form.get('days') });
  if (!input.success) return { error: 'invalidGrant' };
  try {
    if (!await prismadb.store.findUnique({ where: { id: storeId }, select: { id: true } })) {
      return { error: 'missingShop' };
    }
    await grantApiAccess(storeId, actorId, input.data.label, [...new Set(input.data.scopes)], input.data.days);
    refreshApiKeyPages(storeId);
    return { message: 'granted' };
  } catch (error) {
    console.error('[API_GRANT_CREATE]', error);
    return { error: 'failed' };
  }
}

export async function managePlatformKey(storeId: string, _state: ApiKeyActionState, form: FormData): Promise<ApiKeyActionState> {
  const actorId = await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'invalidShop' };
  return manageApiKey(storeId, actorId, form);
}

export async function setShopSuspended(
  storeId: string,
  suspend: boolean,
  _state: ShopStatusState,
): Promise<ShopStatusState> {
  await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'invalidShop' };

  try {
    const shop = await prismadb.store.findUnique({
      where: { id: storeId },
      select: { status: true, statusBeforeSuspension: true, updatedAt: true },
    });
    if (!shop) return { error: 'missingShop' };
    if (suspend ? shop.status !== 'SUSPENDED' : shop.status === 'SUSPENDED') {
      const { count } = await prismadb.store.updateMany({
        where: {
          id: storeId,
          updatedAt: shop.updatedAt,
          ...(shop.status === null
            ? { OR: [{ status: null }, { status: { isSet: false } }] }
            : { status: shop.status }),
        },
        data: shop.status === 'SUSPENDED'
          ? {
              status: shop.statusBeforeSuspension === 'LEGACY' ? null : shop.statusBeforeSuspension ?? 'DRAFT',
              statusBeforeSuspension: null,
            }
          : { status: 'SUSPENDED', statusBeforeSuspension: shop.status ?? 'LEGACY' },
      });
      if (count === 0) return { error: 'stale' };
    }
    revalidatePath(`/platform/shops/${storeId}`);
    revalidatePath(`/${storeId}`, 'layout');
    return {};
  } catch (error) {
    console.error('[SHOP_SUSPENSION]', error);
    return { error: 'failed' };
  }
}
