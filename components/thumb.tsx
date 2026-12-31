import Image from 'next/image';
import { ImageOff } from 'lucide-react';

import { cn } from '@/lib/utils';

export function Thumb({ src, wide }: { src?: string | null; wide?: boolean }) {
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground', wide ? 'h-10 w-20' : 'size-10')}>
      {src
        ? <Image src={src} alt="" fill sizes={wide ? '80px' : '40px'} unoptimized={!src.startsWith('https://res.cloudinary.com/')} className="object-cover" />
        : <ImageOff className="size-4" />}
    </span>
  );
}
