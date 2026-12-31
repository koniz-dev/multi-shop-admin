'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { useReadOnly } from '@/components/read-only';

interface Options<T> {
  success: string;
  /** Explains a 409 for this action, such as a record that is still in use. */
  conflict?: string;
  redirectTo?: string | ((result: T) => string);
}

export function useMutation() {
  const t = useTranslations('errors');
  const router = useRouter();
  const readOnly = useReadOnly();
  const [pending, setPending] = useState(false);

  async function run<T>(request: () => Promise<{ data: T }>, { success, conflict, redirectTo }: Options<T>) {
    if (readOnly) {
      toast.error(t('demo'));
      return false;
    }
    setPending(true);
    try {
      const { data } = await request();
      toast.success(success);
      if (redirectTo) router.push(typeof redirectTo === 'function' ? redirectTo(data) : redirectTo);
      router.refresh();
      return true;
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      toast.error(
        status === 409 ? conflict ?? t('conflict')
          : status === 400 ? t('invalid')
          : status === 403 ? t('forbidden')
          : status === 404 ? t('missing')
          : status ? t('server')
          : t('network'),
      );
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}
