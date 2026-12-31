import { cn } from '@/lib/utils';

export function Swatch({ value, className }: { value: string; className?: string }) {
  return <span aria-hidden="true" className={cn('size-4 shrink-0 rounded-full border border-foreground/20', className)} style={{ backgroundColor: value }} />;
}
