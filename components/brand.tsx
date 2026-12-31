import { useTranslations } from 'next-intl';

export function BrandMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M7 13.5 9 8h14l2 5.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" className="fill-primary-foreground" />
      <path d="M9.5 18.5V24h13v-5.5" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
    </svg>
  );
}

export function Brand() {
  const t = useTranslations('app');
  return (
    <span className="flex items-center gap-2.5 font-semibold">
      <BrandMark />
      {t('name')}
    </span>
  );
}
