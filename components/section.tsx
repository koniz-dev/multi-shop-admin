import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function Section({ title, description, action, children, className, id }: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn('min-w-0 scroll-mt-20 rounded-xl border bg-card text-card-foreground', className)}>
      {title && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="space-y-1">
            <h2 className="font-semibold leading-snug">{title}</h2>
            {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
