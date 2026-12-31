import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';

export function NotFoundMessage() {
  const t = useTranslations('notFound');
  return (
    <div className="flex min-h-[70dvh] items-center justify-center">
      <EmptyState icon={<SearchX />} heading="h1" title={t('title')} description={t('description')}>
        <Button asChild><Link href="/">{t('home')}</Link></Button>
      </EmptyState>
    </div>
  );
}
