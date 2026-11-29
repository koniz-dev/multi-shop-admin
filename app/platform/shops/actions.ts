'use server';

import { revalidatePath } from 'next/cache';

import { grantApiAccess } from '@/lib/api-credentials';
import { apiKeyId, grantInput, manageApiKey, refreshApiKeyPages, type ApiKeyActionState } from '@/lib/api-key-actions';
import { requirePlatformAdmin } from '@/lib/platform-access';
import prismadb from '@/lib/prismadb';

export async function createGrant(storeId: string, _state: ApiKeyActionState, form: FormData): Promise<ApiKeyActionState> {
  const actorId = await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'Shop không hợp lệ.' };
  const input = grantInput.safeParse({ label: form.get('label'), scopes: form.getAll('scopes'), days: form.get('days') });
  if (!input.success) return { error: 'Nhập tên, chọn quyền và đặt hạn từ 1 đến 365 ngày.' };
  try {
    if (!await prismadb.store.findUnique({ where: { id: storeId }, select: { id: true } })) {
      return { error: 'Shop không tồn tại.' };
    }
    await grantApiAccess(storeId, actorId, input.data.label, [...new Set(input.data.scopes)], input.data.days);
    refreshApiKeyPages(storeId);
    return { message: 'Đã cấp quyền. Chủ shop có thể phát hành key trong Settings.' };
  } catch (error) {
    console.error('[API_GRANT_CREATE]', error);
    return { error: 'Không thể cấp quyền. Vui lòng thử lại.' };
  }
}

export async function managePlatformKey(storeId: string, _state: ApiKeyActionState, form: FormData): Promise<ApiKeyActionState> {
  const actorId = await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'Shop không hợp lệ.' };
  return manageApiKey(storeId, actorId, form);
}

export async function setShopSuspended(
  storeId: string,
  suspend: boolean,
  _state: { error?: string },
): Promise<{ error?: string }> {
  await requirePlatformAdmin();
  if (!apiKeyId.safeParse(storeId).success) return { error: 'Shop không hợp lệ.' };

  try {
    const shop = await prismadb.store.findUnique({
      where: { id: storeId },
      select: { status: true, statusBeforeSuspension: true, updatedAt: true },
    });
    if (!shop) return { error: 'Shop không tồn tại.' };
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
      if (count === 0) return { error: 'Trạng thái shop vừa thay đổi. Hãy tải lại trang và thử lại.' };
    }
    revalidatePath(`/platform/shops/${storeId}`);
    revalidatePath(`/${storeId}/settings`);
    return {};
  } catch (error) {
    console.error('[SHOP_SUSPENSION]', error);
    return { error: 'Không thể cập nhật trạng thái shop. Vui lòng thử lại.' };
  }
}
