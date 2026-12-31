'use client';

import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';

export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errorPage');
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <EmptyState icon={<TriangleAlert />} heading="h1" title={t('title')} description={t('description')}>
        <Button onClick={reset}>{t('retry')}</Button>
        {error.digest && <p className="font-mono text-xs text-muted-foreground">{error.digest}</p>}
      </EmptyState>
    </div>
  );
}
