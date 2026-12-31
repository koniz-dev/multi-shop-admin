'use client';

import axios from 'axios';
import type { FulfillmentStatus } from '@prisma/client';
import { type FormEvent, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMutation } from '@/hooks/use-mutation';
import { cn } from '@/lib/utils';

const steps = ['PREPARING', 'SHIPPED', 'DELIVERED'] as const;
const maxLength = 80;

export function Delivery({ endpoint, status, carrier, trackingCode, times }: {
  endpoint: string;
  status: FulfillmentStatus;
  carrier: string;
  trackingCode: string;
  /** When each step happened, already formatted. */
  times: Partial<Record<FulfillmentStatus, string>>;
}) {
  const t = useTranslations('delivery');
  const common = useTranslations('common');
  const { pending, run } = useMutation();
  const [target, setTarget] = useState<FulfillmentStatus | null>(null);
  const [values, setValues] = useState({ carrier, trackingCode });
  const current = steps.indexOf(status);
  const changed = values.carrier !== carrier || values.trackingCode !== trackingCode;

  async function save(next: FulfillmentStatus) {
    setTarget(next);
    const saved = await run(() => axios.patch(endpoint, { fulfillment: next, ...values }), {
      success: next === status ? common('saved') : t(`done.${next}`),
      conflict: t('notPaid'),
    });
    if (saved && next === 'PREPARING') setValues({ carrier: '', trackingCode: '' });
  }

  const previous = status === 'DELIVERED' ? 'SHIPPED' : 'PREPARING';
  const spinner = (step: FulfillmentStatus) => pending && target === step && <Loader2 className="animate-spin" />;
  return (
    <Section title={t('title')}>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step} aria-current={index === current ? 'step' : undefined} className="flex gap-3 text-sm">
            <span className={cn(
              'grid size-6 shrink-0 place-content-center rounded-full border text-xs font-medium tabular-nums',
              index <= current ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground',
            )}>
              {index < current ? <Check className="size-3.5" aria-label={t('stepDone')} /> : index + 1}
            </span>
            <span>
              <span className={cn('block leading-6', index === current ? 'font-medium' : 'text-muted-foreground')}>{t(`steps.${step}`)}</span>
              {times[step] && <span className="block text-xs text-muted-foreground">{times[step]}</span>}
            </span>
          </li>
        ))}
      </ol>
      <form
        className="mt-6 space-y-4 border-t pt-5"
        onSubmit={(event: FormEvent) => { event.preventDefault(); void save(status === 'PREPARING' ? 'SHIPPED' : status); }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="carrier">{t('carrier')}</Label>
            <Input id="carrier" maxLength={maxLength} disabled={pending} placeholder={t('carrierPlaceholder')} value={values.carrier}
              onChange={({ target: { value } }) => setValues((old) => ({ ...old, carrier: value }))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tracking">{t('trackingCode')}</Label>
            <Input id="tracking" maxLength={maxLength} disabled={pending} value={values.trackingCode}
              onChange={({ target: { value } }) => setValues((old) => ({ ...old, trackingCode: value }))} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t('hint')}</p>
        <div className="flex flex-wrap gap-2">
          {status === 'PREPARING'
            ? <Button type="submit" disabled={pending}>{spinner('SHIPPED')}{t('mark.SHIPPED')}</Button>
            : (
              <>
                {status === 'SHIPPED' && (
                  <Button type="button" disabled={pending} onClick={() => save('DELIVERED')}>{spinner('DELIVERED')}{t('mark.DELIVERED')}</Button>
                )}
                {changed && <Button type="submit" variant="outline" disabled={pending}>{spinner(status)}{common('save')}</Button>}
                <Button type="button" variant="ghost" disabled={pending} onClick={() => save(previous)}>{spinner(previous)}{t(`undo.${previous}`)}</Button>
              </>
            )}
        </div>
      </form>
    </Section>
  );
}
