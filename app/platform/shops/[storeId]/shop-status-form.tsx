'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';

export function ShopStatusForm({ action, suspended }: {
  action: (state: { error?: string }) => Promise<{ error?: string }>;
  suspended: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-2 rounded-md border p-4">
      <h2 className="text-lg font-semibold">Truy cập storefront</h2>
      <p>{suspended ? 'Shop đang tạm khóa.' : 'Tạm khóa sẽ ẩn storefront và chặn checkout mới.'}</p>
      <Button type="submit" disabled={pending} variant={suspended ? 'outline' : 'destructive'}>
        {suspended ? 'Khôi phục trạng thái trước khi khóa' : 'Tạm khóa shop'}
      </Button>
      <p role="status">{state.error}</p>
    </form>
  );
}
