import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('common');
  return (
    <div role="status" className="flex min-h-[60dvh] items-center justify-center text-muted-foreground">
      <Loader2 className="size-6 animate-spin" /><span className="sr-only">{t('loading')}</span>
    </div>
  );
}
