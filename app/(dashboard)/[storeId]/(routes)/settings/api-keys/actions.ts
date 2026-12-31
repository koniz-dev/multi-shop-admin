'use server';

import { auth } from '@clerk/nextjs/server';

import { manageApiKey, type ApiKeyActionState } from '@/lib/api-key-actions';
import { findManagedStore } from '@/lib/store-access';

export async function manageShopKey(storeId: string, _state: ApiKeyActionState, form: FormData): Promise<ApiKeyActionState> {
  const { userId } = await auth();
  if (!userId || !await findManagedStore(userId, storeId)) return { error: 'forbidden' };
  return manageApiKey(storeId, userId, form);
}
