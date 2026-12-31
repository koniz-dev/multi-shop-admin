'use client';

import { startTransition, useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import type { ShopStatusState } from '../actions';

export function ShopStatusForm({ action, name, suspended }: {
  action: (state: ShopStatusState) => Promise<ShopStatusState>;
  name: string;
  suspended: boolean;
}) {
  const t = useTranslations('platform');
  const errors = useTranslations('apiKeys.messages');
  const [state, submit, pending] = useActionState(action, {});
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="space-y-3">
      <Button type="button" disabled={pending} variant={suspended ? 'default' : 'destructive'}
        onClick={() => suspended ? startTransition(submit) : setConfirming(true)}>
        {t(suspended ? 'restore' : 'suspend')}
      </Button>
      <p role="status" className="text-sm text-destructive empty:hidden">{state.error && errors(state.error)}</p>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={t('suspendTitle', { name })}
        description={t('suspendHint')} confirm={t('suspend')} pending={pending}
        onConfirm={() => { setConfirming(false); startTransition(submit); }} />
    </div>
  );
}
