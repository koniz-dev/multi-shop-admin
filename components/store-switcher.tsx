'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Check, ChevronsUpDown, PlusCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BrandMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export default function StoreSwitcher({ items }: { items: { id: string; name: string }[] }) {
  const t = useTranslations('storeSwitcher');
  const params = useParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = items.find((item) => item.id === params.storeId);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" role="combobox" aria-expanded={open} aria-label={t('label', { name: current?.name ?? '' })}
          className="h-11 w-full min-w-0 justify-start px-2">
          <BrandMark className="size-7 shrink-0" />
          <span className="truncate font-semibold">{current?.name}</span>
          <ChevronsUpDown className="ml-auto opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-0">
        <Command>
          {items.length > 5 && <CommandInput placeholder={t('search')} />}
          <CommandList>
            <CommandEmpty>{t('empty')}</CommandEmpty>
            <CommandGroup heading={t('heading')}>
              {items.map((store) => (
                <CommandItem key={store.id} value={`${store.name} ${store.id}`} onSelect={() => go(`/${store.id}`)}>
                  <span className="truncate">{store.name}</span>
                  <Check className={cn('ml-auto', current?.id !== store.id && 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem onSelect={() => go('/requests')}><PlusCircle />{t('request')}</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
