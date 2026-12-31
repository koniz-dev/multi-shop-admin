'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';

interface Props {
  storeId: string;
  status: 'DRAFT' | 'PUBLISHED' | 'SUSPENDED' | null;
  config: { slug: string; billboardId: string | null; pilotRoute: 'LEGACY' | 'SLUG' | null } | null;
  billboards: { id: string; label: string }[];
  origin: string | null;
}

export default function StorefrontForm({ storeId, status, config, billboards, origin }: Props) {
  const t = useTranslations('storefront');
  const common = useTranslations('common');
  const router = useRouter();
  const [pending, setPending] = useState<'save' | 'publish' | null>(null);
  const [slug, setSlug] = useState(config?.slug ?? '');
  const locked = Boolean(config);
  const published = status === 'PUBLISHED';
  const suspended = status === 'SUSPENDED';
  const canPublish = !published && config?.pilotRoute !== 'LEGACY';
  const url = `${origin ?? ''}/s/${slug || t('slugExample')}`;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const publish = submitter?.getAttribute('value') === 'publish';
    setPending(publish ? 'publish' : 'save');
    try {
      const response = await fetch(`/api/stores/${storeId}/storefront`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, billboardId: data.get('billboardId') || null, publish }),
      });
      if (response.ok) {
        toast.success(t(publish ? 'publishedToast' : 'savedToast'));
        router.refresh();
      } else {
        toast.error(t(response.status === 409 ? 'slugTaken' : response.status === 400 ? 'invalid' : 'failed'));
      }
    } catch {
      toast.error(t('failed'));
    } finally {
      setPending(null);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="slug">{t('slug')}</Label>
        <Input id="slug" name="slug" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase())}
          readOnly={locked} required minLength={2} maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          title={t('slugRule')} autoComplete="off" aria-describedby="slug-help" className={locked ? 'bg-muted' : undefined} />
        <div id="slug-help" className="space-y-1 text-sm text-muted-foreground">
          <p className="flex items-center gap-1 break-all">
            {url}
            {locked && (
              <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label={t('copyUrl')}
                onClick={() => navigator.clipboard.writeText(url).then(() => toast.success(common('copied')), () => toast.error(common('copyFailed')))}>
                <Copy />
              </Button>
            )}
          </p>
          <p>{t(locked ? 'slugLocked' : 'slugHint')}</p>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="billboardId">{t('banner')}</Label>
        <NativeSelect id="billboardId" name="billboardId" defaultValue={config?.billboardId ?? ''}>
          <option value="">{t('noBanner')}</option>
          {billboards.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </NativeSelect>
      </div>
      <div className="flex flex-wrap gap-2">
        {canPublish && (
          <Button disabled={!!pending || suspended} type="submit" value="publish">
            {pending === 'publish' && <Loader2 className="animate-spin" />}{t('publish')}
          </Button>
        )}
        <Button disabled={!!pending || suspended} type="submit" value="save" variant={canPublish ? 'outline' : 'default'}>
          {pending === 'save' && <Loader2 className="animate-spin" />}{common('save')}
        </Button>
      </div>
    </form>
  );
}
