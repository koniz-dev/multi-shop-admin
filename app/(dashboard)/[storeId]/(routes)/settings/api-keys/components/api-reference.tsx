'use client';

import { Copy } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

const endpoints = [
  { method: 'GET', path: 'api/integrations/{storeId}/catalog', use: 'catalog', access: 'catalog:read' },
  { method: 'POST', path: 'api/integrations/{storeId}/checkout', use: 'checkout', access: 'checkout:create' },
  { method: 'GET', path: 'api/{storeId}/products', use: 'products', access: null },
  { method: 'GET', path: 'api/{storeId}/products/{productId}', use: 'product', access: null },
  { method: 'GET', path: 'api/{storeId}/categories', use: 'categories', access: null },
  { method: 'GET', path: 'api/{storeId}/billboards', use: 'billboards', access: null },
  { method: 'GET', path: 'api/{storeId}/sizes', use: 'sizes', access: null },
  { method: 'GET', path: 'api/{storeId}/colors', use: 'colors', access: null },
] as const;

export function ApiReference({ origin, storeId }: { origin: string; storeId: string }) {
  const t = useTranslations('apiKeys');
  const common = useTranslations('common');
  return (
    <ul className="-my-3 divide-y">
      {endpoints.map(({ method, path, use, access }) => {
        const url = `${origin}/${path.replace('{storeId}', storeId)}`;
        return (
          <li key={path} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-medium">{t(`endpoints.${use}`)}</span>
                <span className="text-muted-foreground">{access ? t('needsScope', { scope: access }) : t('public')}</span>
              </p>
              <code className="block break-all text-xs text-muted-foreground"><b className="font-semibold text-foreground">{method}</b> {url}</code>
            </div>
            <Button variant="ghost" size="icon" aria-label={t('copyEndpoint', { name: t(`endpoints.${use}`) })}
              onClick={() => navigator.clipboard.writeText(url).then(() => toast.success(common('copied')), () => toast.error(common('copyFailed')))}>
              <Copy />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
