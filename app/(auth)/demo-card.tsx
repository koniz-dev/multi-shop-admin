import { auth } from '@clerk/nextjs/server';
import { cache } from 'react';
import { getTranslations } from 'next-intl/server';

import { ClientOnly } from '@/components/client-only';
import { findDemoUserId } from '@/lib/demo';
import { DemoButton } from './demo-button';

const showDemo = cache(async () => {
  // Clerk sends people who are signed in on to the app.
  const { userId } = await auth();
  if (userId) return false;
  // Signing in has to work even when the demo can't be looked up.
  return !!await findDemoUserId().catch((error) => {
    console.error('[DEMO_LOOKUP]', error);
    return null;
  });
});

/** Sits in the blue panel on wide screens and above the form, in one row, on narrow ones. */
export async function DemoCard({ compact }: { compact?: boolean }) {
  if (!await showDemo()) return null;
  const t = await getTranslations('demo');
  if (compact) {
    return (
      <section aria-label={t('title')} className="mb-5 w-full max-w-[25rem] lg:hidden">
        <ClientOnly><DemoButton /></ClientOnly>
      </section>
    );
  }
  return (
    <section aria-label={t('title')} className="max-w-md space-y-3 rounded-xl border border-white/20 bg-[#17368a] p-5">
      <div className="space-y-1">
        <h2 className="font-semibold">{t('title')}</h2>
        <p className="text-sm text-white/85">{t('description')}</p>
      </div>
      <ClientOnly><DemoButton /></ClientOnly>
    </section>
  );
}
