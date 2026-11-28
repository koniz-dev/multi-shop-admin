import { ApiScope } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { changeApiCredential } from '@/lib/api-credentials';

export type ApiKeyActionState = { error?: string; message?: string; secret?: string };
export const apiKeyId = z.string().regex(/^[a-f\d]{24}$/);
export const grantInput = z.object({
  label: z.string().trim().min(2).max(100),
  scopes: z.array(z.nativeEnum(ApiScope)).min(1).max(2),
  days: z.coerce.number().int().min(1).max(365),
});

export function refreshApiKeyPages(storeId: string) {
  revalidatePath(`/platform/shops/${storeId}`);
  revalidatePath(`/${storeId}/settings/api-keys`);
}

export async function manageApiKey(storeId: string, userId: string, form: FormData): Promise<ApiKeyActionState> {
  const input = z.object({
    grantId: apiKeyId,
    version: z.coerce.number().int().nonnegative(),
    operation: z.enum(['issue', 'rotate', 'revoke']),
  }).safeParse({
    grantId: form.get('grantId'),
    version: form.get('version') ?? undefined,
    operation: form.get('operation'),
  });
  if (!input.success) return { error: 'Thao tác không hợp lệ.' };
  try {
    const result = await changeApiCredential(storeId, input.data.grantId, userId, input.data.version, input.data.operation);
    refreshApiKeyPages(storeId);
    return result;
  } catch (error) {
    console.error('[API_KEY_CHANGE]', error);
    return { error: 'Không thể thay đổi key. Vui lòng thử lại.' };
  }
}
