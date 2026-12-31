'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export function ResendEmail({ endpoint }: { endpoint: string }) {
  const t = useTranslations('orders');
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function send() {
    setPending(true);
    try {
      // The request can succeed while the mail server refuses the message.
      const { data } = await axios.post<{ result: 'sent' | 'failed' }>(endpoint);
      if (data.result === 'sent') toast.success(t('emailSent'));
      else toast.error(t('emailFailed'));
      router.refresh();
    } catch (error) {
      toast.error(t(axios.isAxiosError(error) && error.response?.status === 409 ? 'emailBusy' : 'emailFailed'));
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={send}>
      {pending && <Loader2 className="animate-spin" />}{t('resendEmail')}
    </Button>
  );
}
