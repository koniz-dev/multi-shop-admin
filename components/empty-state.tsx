import type { ReactNode } from 'react';

export function EmptyState({ icon, title, heading: Title = 'p', description, children }: {
  icon?: ReactNode;
  title: string;
  /** Use h1 when this message is the whole page. */
  heading?: 'h1' | 'p';
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon && <span className="text-muted-foreground [&_svg]:size-8 [&_svg]:stroke-[1.5]">{icon}</span>}
      <div className="space-y-1">
        <Title className="font-medium">{title}</Title>
        {description && <p className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
