'use client';

import { useClerk } from '@clerk/nextjs';
import { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { createDemoTicket } from './actions';

export function DemoButton() {
  const t = useTranslations('demo');
  const clerk = useClerk();
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle');

  async function start() {
    setState('pending');
    try {
      const ticket = await createDemoTicket();
      if (!ticket || !clerk.client) throw new Error('No demo ticket');
      const { createdSessionId } = await clerk.client.signIn.create({ strategy: 'ticket', ticket });
      await clerk.setActive({ session: createdSessionId });
      window.location.assign('/');
    } catch (error) {
      console.error(error);
      setState('failed');
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" className="w-full text-foreground" disabled={state === 'pending' || !clerk.loaded} onClick={start}>
        {t('start')}{state === 'pending' ? <Loader2 className="animate-spin" /> : <ArrowRight />}
      </Button>
      {state === 'failed' && <p role="alert" className="rounded-md bg-card px-3 py-2 text-sm text-destructive">{t('failed')}</p>}
    </div>
  );
}
