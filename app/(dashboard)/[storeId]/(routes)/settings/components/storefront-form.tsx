'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  storeId: string;
  status: 'DRAFT' | 'PUBLISHED' | 'SUSPENDED' | null;
  config: { slug: string; billboardId: string | null; pilotRoute: 'LEGACY' | 'SLUG' | null } | null;
  billboards: { id: string; label: string }[];
  storefrontOrigin: string | null;
}

export default function StorefrontForm({ storeId, status, config, billboards, storefrontOrigin }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [savedSlug, setSavedSlug] = useState(config?.slug);
  const [published, setPublished] = useState(status === 'PUBLISHED');
  const suspended = status === 'SUSPENDED';
  const onLegacyRoute = config?.pilotRoute === 'LEGACY';
  const path = savedSlug ? `/s/${savedSlug}` : null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const publish = submitter?.getAttribute('value') === 'publish';
    setPending(true);
    try {
      const response = await fetch(`/api/stores/${storeId}/storefront`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: data.get('slug'),
          billboardId: data.get('billboardId') || null,
          publish,
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      const { slug } = await response.json() as { slug: string };
      setSavedSlug(slug);
      if (publish) setPublished(true);
      toast.success(publish ? 'Storefront published.' : 'Storefront settings saved.');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save storefront settings.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-8 max-w-lg space-y-4">
      <h2 className="text-xl font-semibold">Storefront</h2>
      {suspended && <p role="status">This shop is suspended.</p>}
      {onLegacyRoute && <p role="status">Pilot traffic currently uses the legacy storefront.</p>}
      {path && published && !onLegacyRoute && (
        storefrontOrigin
          ? <a href={storefrontOrigin + path} className="underline">{storefrontOrigin + path}</a>
          : <p>Storefront path: <code>{path}</code></p>
      )}
      <form onSubmit={save} className="space-y-4">
        <label className="block space-y-1">
          <span>Shop URL slug</span>
          <Input
            key={savedSlug}
            name="slug"
            defaultValue={savedSlug}
            readOnly={Boolean(savedSlug)}
            required
            minLength={2}
            maxLength={80}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            aria-describedby="storefront-slug-help"
          />
        </label>
        <p id="storefront-slug-help" className="text-sm text-muted-foreground">
          Use lowercase letters, numbers and hyphens. The slug stays fixed after saving.
        </p>
        <label className="block space-y-1">
          <span>Home banner</span>
          <select name="billboardId" defaultValue={config?.billboardId ?? ''}
            className="block w-full rounded-md border bg-background p-2 text-sm">
            <option value="">No banner</option>
            {billboards.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <div className="flex gap-3">
          <Button disabled={pending || suspended} type="submit" variant={published ? 'default' : 'outline'}>Save settings</Button>
          {!published && !onLegacyRoute && <Button disabled={pending || suspended} type="submit" value="publish">Publish storefront</Button>}
        </div>
      </form>
    </section>
  );
}
