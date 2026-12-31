'use client';

import axios from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMutation } from '@/hooks/use-mutation';

export function SettingsForm({ store, children }: {
  store: { id: string; name: string };
  /** Sections between the name and deleting the shop. */
  children: ReactNode;
}) {
  const t = useTranslations('settings');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const update = useMutation();
  const removal = useMutation();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const form = useForm({
    resolver: zodResolver(z.object({ name: z.string().trim().min(2, v('min', { count: 2 })).max(100, v('max', { count: 100 })) })),
    defaultValues: { name: store.name },
  });
  const endpoint = `/api/stores/${store.id}`;

  return (
    <>
      <Section title={t('general')}>
        <Form {...form}>
          <form noValidate className="space-y-5" onSubmit={form.handleSubmit((data) => update.run(() => axios.patch(endpoint, data), { success: common('saved') }))}>
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>{t('name')}</FormLabel>
                <FormControl><Input disabled={update.pending} className="max-w-md" {...field} /></FormControl>
                <FormDescription>{t('nameHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )} />
            <Button type="submit" disabled={update.pending}>{update.pending && <Loader2 className="animate-spin" />}{common('save')}</Button>
          </form>
        </Form>
      </Section>
      {children}
      <Section title={t('danger')} description={t('dangerHint')} className="border-destructive/40">
        <Button type="button" variant="destructive" onClick={() => { setTyped(''); setConfirming(true); }}>{t('delete')}</Button>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={common('deleteTitle', { name: store.name })}
          description={t('deleteDescription')}
          confirm={t('delete')}
          pending={removal.pending}
          disabled={typed.trim() !== store.name.trim()}
          onConfirm={async () => {
            await removal.run(() => axios.delete(endpoint), {
              success: common('deleted', { name: store.name }), conflict: t('inUse'), redirectTo: '/',
            });
            setConfirming(false);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="confirm-name" className="leading-snug">{t('typeName', { name: store.name })}</Label>
            <Input id="confirm-name" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
          </div>
        </ConfirmDialog>
      </Section>
    </>
  );
}
