import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('common');
  return (
    <div role="status" className="animate-pulse space-y-6">
      <span className="sr-only">{t('loading')}</span>
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-md bg-muted" />
        <div className="h-4 w-80 max-w-full rounded-md bg-muted" />
      </div>
      <div className="space-y-px overflow-hidden rounded-xl border">
        {Array.from({ length: 7 }, (_, index) => <div key={index} className="h-14 bg-muted/60" />)}
      </div>
    </div>
  );
}
