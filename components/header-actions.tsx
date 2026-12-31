import { SignOutButton, UserButton } from '@clerk/nextjs';
import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ClientOnly } from '@/components/client-only';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';

export function HeaderActions({ readOnly }: { readOnly?: boolean }) {
  const t = useTranslations('demo');
  return (
    <>
      <LocaleSwitcher />
      <ThemeToggle />
      {/* Visitors share the demo account, so its profile and password stay out of reach. */}
      {readOnly
        ? <ClientOnly><SignOutButton><Button variant="ghost" size="sm"><LogOut />{t('leave')}</Button></SignOutButton></ClientOnly>
        : <span className="ml-1 flex size-7 items-center"><ClientOnly><UserButton /></ClientOnly></span>}
    </>
  );
}
