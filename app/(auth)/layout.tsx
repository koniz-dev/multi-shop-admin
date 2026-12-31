import { type ReactNode, Suspense } from 'react';
import { ClipboardCheck, PackagePlus, Store } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Brand, BrandMark } from '@/components/brand';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { DemoCard } from './demo-card';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('auth');
  const steps = [
    { icon: <ClipboardCheck />, text: t('request') },
    { icon: <PackagePlus />, text: t('catalog') },
    { icon: <Store />, text: t('publish') },
  ];
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between gap-6 overflow-hidden bg-[#1b3f9f] p-10 text-white lg:flex xl:px-14">
        <BrandMark className="absolute -bottom-24 -right-24 size-[28rem] opacity-15" />
        <p className="text-lg font-semibold">{t('app')}</p>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">{t('headline')}</h2>
          <ol className="space-y-3">
            {steps.map(({ icon, text }) => (
              <li key={text} className="flex items-start gap-3 [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0">{icon}<span>{text}</span></li>
            ))}
          </ol>
        </div>
        <div className="relative space-y-4">
          <Suspense fallback={<div className="h-40" />}><DemoCard /></Suspense>
          <p className="text-sm text-white/80">{t('note')}</p>
        </div>
      </aside>
      <div className="flex flex-col">
        <header className="flex h-16 items-center px-4 sm:px-6">
          <span className="lg:hidden"><Brand /></span>
          <div className="ml-auto flex gap-1"><LocaleSwitcher /><ThemeToggle /></div>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-4 pb-8 pt-2 lg:py-1">
          <Suspense><DemoCard compact /></Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}
