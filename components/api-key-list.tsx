import { KeyRound } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/empty-state';
import { Section } from '@/components/section';
import { StatusBadge, type Tone } from '@/components/status-badge';
import type { ApiKeyActionState } from '@/lib/api-key-actions';
import { apiScopeLabels, listApiGrants } from '@/lib/api-credentials';
import { CredentialForm } from './api-key-forms';

const tones = { revoked: 'neutral', expired: 'danger', active: 'success', noKey: 'warning' } satisfies Record<string, Tone>;

export async function ApiKeyList({ storeId, action }: {
  storeId: string;
  action: (state: ApiKeyActionState, form: FormData) => Promise<ApiKeyActionState>;
}) {
  const [t, format, grants] = await Promise.all([getTranslations('apiKeys'), getFormatter(), listApiGrants(storeId)]);
  const dateTime = (date: Date) => format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' });
  if (!grants.length) {
    return <Section><EmptyState icon={<KeyRound />} title={t('emptyTitle')} description={t('emptyHint')} /></Section>;
  }
  const now = new Date();
  return (
    <ul className="space-y-4">
      {grants.map((grant) => {
        const ready = !grant.revokedAt && grant.expiresAt > now;
        const status = grant.revokedAt ? 'revoked' : !ready ? 'expired' : grant.credentials.length ? 'active' : 'noKey';
        return (
          <li key={grant.id} className="space-y-4 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 className="font-semibold [overflow-wrap:anywhere]">{grant.label}</h2>
                <p className="text-sm text-muted-foreground">
                  <code>{grant.scopes.map((scope) => apiScopeLabels[scope]).join(', ')}</code> · {t('expires', { date: dateTime(grant.expiresAt) })}
                </p>
              </div>
              <StatusBadge tone={tones[status]}>{t(`statuses.${status}`)}</StatusBadge>
            </div>
            {ready && grant.credentials.map(({ id, retiredAt }) => !retiredAt || retiredAt > now ? (
              <p key={id} className="break-all rounded-md bg-muted px-3 py-2 text-sm">
                <code>ec_{id}</code>
                {retiredAt && <span className="text-muted-foreground"> · {t('retiring', { date: dateTime(retiredAt) })}</span>}
              </p>
            ) : null)}
            {!grant.revokedAt && (
              <CredentialForm action={action} grantId={grant.id} label={grant.label} version={grant.version}
                canIssue={ready && !grant.credentials.length} canRotate={ready && !!grant.credentials.length} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
