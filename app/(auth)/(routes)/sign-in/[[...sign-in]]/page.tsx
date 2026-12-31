import { SignIn } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import { getTranslations } from 'next-intl/server';

import { ClientOnly } from '@/components/client-only';
import { findDemoUserId } from '@/lib/demo';
import { DemoButton } from '../../../demo-button';

export default async function Page() {
  const { userId } = await auth();
  const [t, demo] = await Promise.all([
    getTranslations('demo'),
    // Signing in has to work even when the demo can't be looked up.
    // Clerk sends people who are signed in on to the app.
    userId ? null : findDemoUserId().catch((error) => {
      console.error('[DEMO_LOOKUP]', error);
      return null;
    }),
  ]);
  return (
    <div className="w-full max-w-[25rem] space-y-6">
      {demo && (
        <section aria-labelledby="demo-title" className="space-y-3 rounded-xl border bg-card p-5">
          <div className="space-y-1">
            <h2 id="demo-title" className="font-semibold">{t('title')}</h2>
            <p className="text-sm text-muted-foreground">{t('description')}</p>
          </div>
          <ClientOnly><DemoButton /></ClientOnly>
        </section>
      )}
      <ClientOnly><SignIn /></ClientOnly>
    </div>
  );
}
