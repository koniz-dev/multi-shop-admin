'use client';

import axios from 'axios';
import type { RefundState } from '@prisma/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

export function Refund({ endpoint, state, amount, canRestock, restockDefault }: {
  endpoint: string;
  state: RefundState | null;
  /** Already formatted. */
  amount: string;
  canRestock: boolean;
  restockDefault: boolean;
}) {
  const t = useTranslations('refund');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [restock, setRestock] = useState(restockDefault);

  async function send() {
    setPending(true);
    try {
      const { data } = await axios.post<{ result: RefundState }>(endpoint, { restock: canRestock && restock });
      if (data.result === 'REFUNDED') toast.success(t('done'));
      else if (data.result === 'PENDING') toast(t('pending'));
      else toast.error(t('failed'));
    } catch (error) {
      toast.error(t(axios.isAxiosError(error) && error.response?.status === 409 ? 'refused' : 'unknown'));
    } finally {
      setPending(false);
      setOpen(false);
      router.refresh();
    }
  }

  if (state === 'PENDING') {
    return (
      <div className="space-y-3 text-sm">
        <p role="status">{t('pending')}</p>
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={send}>
          {pending && <Loader2 className="animate-spin" />}{t('check')}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      {state === 'FAILED' && <p className="text-destructive">{t('failed')}</p>}
      <Button type="button" size="sm" variant="outline" onClick={() => { setRestock(restockDefault); setOpen(true); }}>{t('action')}</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title={t('title', { amount })} description={t('description')}
        confirm={t('confirm', { amount })} pending={pending} onConfirm={send}>
        {canRestock && (
          <div className="flex items-start gap-3">
            <Checkbox id="restock" className="mt-0.5" checked={restock} disabled={pending} onCheckedChange={(value) => setRestock(value === true)} />
            <div className="space-y-1">
              <Label htmlFor="restock">{t('restock')}</Label>
              <p className="text-sm text-muted-foreground">{t('restockHint')}</p>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
