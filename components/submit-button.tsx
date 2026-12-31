'use client';

import type { ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';

import { Button } from '@/components/ui/button';

export function SubmitButton({ children, name, value, ...props }: ComponentProps<typeof Button>) {
  const { pending, data } = useFormStatus();
  const active = pending && (!name || data?.get(name) === value);
  return (
    <Button type="submit" name={name} value={value} disabled={pending} {...props}>
      {active && <Loader2 className="animate-spin" />}{children}
    </Button>
  );
}
