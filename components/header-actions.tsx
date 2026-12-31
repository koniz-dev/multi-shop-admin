import { UserButton } from '@clerk/nextjs';

import { ClientOnly } from '@/components/client-only';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';

export function HeaderActions() {
  return (
    <>
      <LocaleSwitcher />
      <ThemeToggle />
      <span className="ml-1 flex size-7 items-center"><ClientOnly><UserButton /></ClientOnly></span>
    </>
  );
}
