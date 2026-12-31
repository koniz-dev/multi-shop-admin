'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { submitAccessRequest } from './actions';

export function RequestForm({ workspaces }: { workspaces: { id: string; name: string }[] }) {
  const t = useTranslations('requests');
  const [kind, setKind] = useState<'SHOP' | 'WORKSPACE'>('SHOP');
  return (
    <form action={submitAccessRequest} className="space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{t('kind')}</legend>
        {(['SHOP', 'WORKSPACE'] as const).map((value) => (
          <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-checked:border-primary has-checked:bg-primary/5">
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="mt-0.5 size-4 accent-primary" />
            <span className="text-sm">
              <span className="block font-medium">{t(`kinds.${value}`)}</span>
              <span className="text-muted-foreground">{t(`kindHints.${value}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="name">{t(kind === 'SHOP' ? 'shopName' : 'workspaceName')}</Label>
        <Input key={kind} id="name" name="name" required minLength={2} maxLength={100}
          placeholder={t(kind === 'SHOP' ? 'shopPlaceholder' : 'workspacePlaceholder')} />
      </div>
      {kind === 'SHOP' && (workspaces.length ? (
        <div className="space-y-2">
          <Label htmlFor="workspaceId">{t('workspace')}</Label>
          <NativeSelect id="workspaceId" name="workspaceId" required defaultValue={workspaces.length === 1 ? workspaces[0].id : ''}>
            <option value="">{t('chooseWorkspace')}</option>
            {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </NativeSelect>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="workspaceName">{t('firstWorkspace')}</Label>
          <Input id="workspaceName" name="workspaceName" required minLength={2} maxLength={100} placeholder={t('workspacePlaceholder')} aria-describedby="workspace-help" />
          <p id="workspace-help" className="text-sm text-muted-foreground">{t('firstWorkspaceHint')}</p>
        </div>
      ))}
      <SubmitButton>{t('submit')}</SubmitButton>
    </form>
  );
}
