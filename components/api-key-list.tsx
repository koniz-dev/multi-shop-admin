import { apiScopeLabels, listApiGrants } from '@/lib/api-credentials';
import type { ApiKeyActionState } from '@/lib/api-key-actions';
import { CredentialForm } from './api-key-forms';

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export async function ApiKeyList({ storeId, action }: {
  storeId: string;
  action: (state: ApiKeyActionState, form: FormData) => Promise<ApiKeyActionState>;
}) {
  const grants = await listApiGrants(storeId);
  if (!grants.length) return <p>Shop này chưa được cấp quyền tích hợp.</p>;
  return (
    <ul className="space-y-3">
      {grants.map((grant) => {
        const ready = !grant.revokedAt && grant.expiresAt > new Date();
        const status = grant.revokedAt ? 'Đã thu hồi' : !ready ? 'Hết hạn' : grant.credentials.length ? 'Đang hoạt động' : 'Chưa phát hành key';
        return (
          <li key={grant.id} className="space-y-2 rounded-md border p-4">
            <h3 className="font-semibold">{grant.label}</h3>
            <p className="text-sm">{grant.scopes.map((scope) => apiScopeLabels[scope]).join(', ')}</p>
            <p className="text-sm">{status} · Hết hạn {dateFormat.format(grant.expiresAt)}</p>
            {ready && grant.credentials.map(({ id, retiredAt }) => !retiredAt || retiredAt > new Date() ? (
              <p key={id} className="break-all font-mono text-sm">ec_{id}{retiredAt && ` · chuyển tiếp tới ${dateFormat.format(retiredAt)}`}</p>
            ) : null)}
            {!grant.revokedAt && (
              <CredentialForm action={action} grantId={grant.id} version={grant.version}
                canIssue={ready && !grant.credentials.length} canRotate={ready && !!grant.credentials.length} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
