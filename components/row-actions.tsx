'use client';

import axios from 'axios';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useMutation } from '@/hooks/use-mutation';

export function RowActions({ id, name, editHref, endpoint, inUse, children }: {
  id: string;
  name: string;
  editHref: string;
  endpoint: string;
  inUse: string;
  children?: ReactNode;
}) {
  const t = useTranslations('common');
  const [confirming, setConfirming] = useState(false);
  const { pending, run } = useMutation();

  async function remove() {
    await run(() => axios.delete(endpoint), { success: t('deleted', { name }), conflict: inUse });
    setConfirming(false);
  }

  return (
    <>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('deleteTitle', { name })}
        description={t('deleteDescription')}
        confirm={t('delete')}
        pending={pending}
        onConfirm={remove}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label={t('actionsFor', { name })}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link href={editHref}><Pencil />{t('edit')}</Link></DropdownMenuItem>
          {children}
          <DropdownMenuItem
            onClick={() => navigator.clipboard.writeText(id).then(
              () => toast.success(t('copied')),
              () => toast.error(t('copyFailed')),
            )}
          >
            <Copy />{t('copyId')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}><Trash2 />{t('delete')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
