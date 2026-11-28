'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ApiKeyActionState } from '@/lib/api-key-actions';

type Action = (state: ApiKeyActionState, form: FormData) => Promise<ApiKeyActionState>;

export function GrantForm({ action }: { action: Action }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-4 rounded-md border p-4">
      <h2 className="text-lg font-semibold">Cấp quyền tích hợp</h2>
      <label className="block space-y-1">Tên tích hợp<Input name="label" required minLength={2} maxLength={100} /></label>
      <fieldset className="space-y-2">
        <legend>Quyền</legend>
        <label className="block"><input type="checkbox" name="scopes" value="CATALOG_READ" /> catalog:read</label>
        <label className="block"><input type="checkbox" name="scopes" value="CHECKOUT_CREATE" /> checkout:create</label>
      </fieldset>
      <label className="block space-y-1">Hạn sử dụng (ngày)<Input name="days" required type="number" min={1} max={365} defaultValue={90} /></label>
      <Button disabled={pending} type="submit">Cấp quyền</Button>
      <p role="status">{state.error ?? state.message}</p>
    </form>
  );
}

export function CredentialForm({ action, grantId, version, canIssue, canRotate }: {
  action: Action; grantId: string; version: number; canIssue: boolean; canRotate: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [dismissedSecret, setDismissedSecret] = useState<string>();
  const secret = !pending && state.secret !== dismissedSecret ? state.secret : undefined;
  return (
    <div className="space-y-3">
      <form action={submit} className="flex flex-wrap gap-2">
        <input type="hidden" name="grantId" value={grantId} />
        <input type="hidden" name="version" value={version} />
        {canIssue && <Button disabled={pending} name="operation" value="issue">Phát hành key</Button>}
        {canRotate && <Button disabled={pending} name="operation" value="rotate" variant="outline">Xoay vòng key</Button>}
        <Button disabled={pending} name="operation" value="revoke" variant="destructive"
          onClick={(event) => {
            if (!window.confirm('Thu hồi ngay tất cả key của quyền tích hợp này?')) event.preventDefault();
          }}>Thu hồi</Button>
      </form>
      <p role="status">{state.error ?? state.message}</p>
      {secret && (
        <div className="space-y-2 rounded-md border p-3">
          <label className="block space-y-1">Secret chỉ hiển thị sau lần phát hành này
            <Input readOnly value={secret} autoComplete="off" spellCheck={false} className="font-mono"
              onFocus={(event) => event.currentTarget.select()} />
          </label>
          <p className="text-sm text-muted-foreground">Lưu vào cấu hình backend. Key cũ còn hiệu lực tối đa 15 phút khi xoay vòng.</p>
          <Button type="button" variant="outline" onClick={() => setDismissedSecret(secret)}>Đã lưu, ẩn secret</Button>
        </div>
      )}
    </div>
  );
}
