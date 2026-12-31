'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
  /** Another path that belongs to this item, for items whose href has other children. */
  match?: string;
  badge?: number;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

function Nav({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations('nav');
  return (
    <nav aria-label={t('main')} className="flex-1 space-y-4 overflow-y-auto px-3 py-3 [scrollbar-width:thin]">
      {groups.map((group, index) => (
        <div key={group.label ?? index} className="space-y-0.5">
          {group.label && <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{group.label}</p>}
          {group.items.map(({ href, label, icon, exact, match, badge }) => {
            const active = pathname === href || (!exact && pathname.startsWith(`${match ?? href}/`));
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0',
                  active
                    ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                {icon}
                <span className="truncate">{label}</span>
                {!!badge && (
                  <span className="ml-auto rounded-full bg-primary px-1.5 text-xs font-medium tabular-nums text-primary-foreground">{badge}</span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function Shell({ brand, groups, actions, footer, children }: {
  brand: ReactNode;
  groups: NavGroup[];
  actions: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations('nav');
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
        {t('skip')}
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-sidebar lg:flex">
        <div className="flex h-16 items-center border-b px-3">{brand}</div>
        <Nav groups={groups} />
        {footer && <div className="border-t p-3">{footer}</div>}
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-6 lg:h-16">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t('open')}><Menu /></Button>
            </DialogTrigger>
            <DialogContent
              aria-describedby={undefined}
              className="inset-y-0 left-0 top-0 flex h-dvh w-[17rem] max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-y-0 border-l-0 bg-sidebar p-0 sm:max-w-[17rem]"
            >
              <DialogTitle className="sr-only">{t('main')}</DialogTitle>
              <div className="flex h-14 items-center border-b pl-3 pr-12">{brand}</div>
              <Nav groups={groups} onNavigate={() => setOpen(false)} />
              {footer && <div className="border-t p-3">{footer}</div>}
            </DialogContent>
          </Dialog>
          <div className="ml-auto flex items-center gap-1">{actions}</div>
        </header>
        <main id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
