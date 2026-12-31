'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useMutation } from '@/hooks/use-mutation';

export function FormActions({ pending, submit, cancelHref, remove }: {
  pending: boolean;
  submit: string;
  cancelHref: string;
  remove?: { name: string; endpoint: string; inUse: string; redirectTo: string };
}) {
  const t = useTranslations('common');
  const [confirming, setConfirming] = useState(false);
  const removal = useMutation();
  const busy = pending || removal.pending;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" disabled={busy}>{pending && <Loader2 className="animate-spin" />}{submit}</Button>
      <Button asChild variant="outline"><Link href={cancelHref}>{t('cancel')}</Link></Button>
      {remove && (
        <>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(true)}
            className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 />{t('delete')}
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={t('deleteTitle', { name: remove.name })}
            description={t('deleteDescription')}
            confirm={t('delete')}
            pending={removal.pending}
            onConfirm={async () => {
              await removal.run(() => axios.delete(remove.endpoint), {
                success: t('deleted', { name: remove.name }),
                conflict: remove.inUse,
                redirectTo: remove.redirectTo,
              });
              setConfirming(false);
            }}
          />
        </>
      )}
    </div>
  );
}
