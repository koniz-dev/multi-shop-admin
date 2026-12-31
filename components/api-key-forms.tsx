'use client';

import { startTransition, useActionState, useState } from 'react';
import { Copy } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ApiKeyActionState } from '@/lib/api-key-actions';
import { cn } from '@/lib/utils';

type Action = (state: ApiKeyActionState, form: FormData) => Promise<ApiKeyActionState>;

function ActionStatus({ state }: { state: ApiKeyActionState }) {
  const t = useTranslations('apiKeys');
  const code = state.error ?? state.message;
  return (
    <p role="status" className={cn('text-sm empty:hidden', state.error ? 'text-destructive' : 'text-success')}>
      {code && t(`messages.${code}`)}
    </p>
  );
}

export function GrantForm({ action }: { action: Action }) {
  const t = useTranslations('apiKeys');
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="space-y-2">
          <Label htmlFor="grant-label">{t('integrationName')}</Label>
          <Input id="grant-label" name="label" required minLength={2} maxLength={100} placeholder={t('integrationPlaceholder')} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="grant-days">{t('days')}</Label>
          <Input id="grant-days" name="days" required type="number" min={1} max={365} defaultValue={90} />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t('scopes')}</legend>
        {(['CATALOG_READ', 'CHECKOUT_CREATE'] as const).map((scope) => (
          <label key={scope} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-primary/5">
            <input type="checkbox" name="scopes" value={scope} className="mt-0.5 size-4 accent-primary" />
            <span className="text-sm">
              <span className="block font-medium">{t(`scopeNames.${scope}`)}</span>
              <span className="text-muted-foreground">{t(`scopeHints.${scope}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} type="submit">{t('grant')}</Button>
        <ActionStatus state={state} />
      </div>
    </form>
  );
}

export function CredentialForm({ action, grantId, label, version, canIssue, canRotate }: {
  action: Action; grantId: string; label: string; version: number; canIssue: boolean; canRotate: boolean;
}) {
  const t = useTranslations('apiKeys');
  const common = useTranslations('common');
  const [state, submit, pending] = useActionState(action, {});
  const [confirming, setConfirming] = useState(false);
  const [dismissedSecret, setDismissedSecret] = useState<string>();
  const secret = !pending && state.secret !== dismissedSecret ? state.secret : undefined;

  function run(operation: 'issue' | 'rotate' | 'revoke') {
    const form = new FormData();
    form.set('grantId', grantId);
    form.set('version', String(version));
    form.set('operation', operation);
    setConfirming(false);
    startTransition(() => submit(form));
  }

  return (
    <div className="space-y-3">
      {secret && (
        <div className="space-y-3 rounded-lg border border-warning/50 bg-warning/5 p-4">
          <div className="space-y-2">
            <Label htmlFor={`secret-${grantId}`}>{t('secretLabel')}</Label>
            <div className="flex gap-2">
              <Input id={`secret-${grantId}`} readOnly value={secret} autoComplete="off" spellCheck={false} className="bg-card font-mono"
                onFocus={(event) => event.currentTarget.select()} />
              <Button type="button" variant="outline" size="icon" aria-label={t('copySecret')}
                onClick={() => navigator.clipboard.writeText(secret).then(() => toast.success(common('copied')), () => toast.error(common('copyFailed')))}>
                <Copy />
              </Button>
            </div>
          </div>
          <p className="text-sm">{t('secretHint')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setDismissedSecret(secret)}>{t('secretSaved')}</Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {canIssue && <Button size="sm" disabled={pending} onClick={() => run('issue')}>{t('issue')}</Button>}
        {canRotate && <Button size="sm" disabled={pending} onClick={() => run('rotate')} variant="outline">{t('rotate')}</Button>}
        <Button size="sm" disabled={pending} variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setConfirming(true)}>{t('revoke')}</Button>
        <ActionStatus state={state} />
      </div>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={t('revokeTitle', { name: label })}
        description={t('revokeHint')} confirm={t('revoke')} pending={pending} onConfirm={() => run('revoke')} />
    </div>
  );
}
