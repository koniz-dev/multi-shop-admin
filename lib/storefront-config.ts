import { z } from 'zod';

import prismadb from '@/lib/prismadb';

export const storefrontSlug = z.string().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export function findPublicStorefront(slug: string) {
  return prismadb.storefrontConfig.findUnique({
    where: {
      slug, store: { status: 'PUBLISHED' },
      OR: [{ pilotRoute: 'SLUG' }, { pilotRoute: null }, { pilotRoute: { isSet: false } }],
    },
    select: {
      slug: true,
      billboardId: true,
      store: { select: { id: true, name: true } },
    },
  });
}

export async function findStorefrontForRouting(slug: string) {
  const config = await prismadb.storefrontConfig.findUnique({
    where: { slug },
    select: {
      slug: true, billboardId: true, pilotRoute: true, legacyUrl: true,
      store: { select: { id: true, name: true, status: true } },
    },
  });
  if (!config) return null;
  const status = config.store.status;
  if (config.pilotRoute === 'LEGACY') {
    const legacyUrl = config.legacyUrl && storefrontOrigin(config.legacyUrl);
    return legacyUrl && (status === null || status === 'PUBLISHED') ? { ...config, legacyUrl } : null;
  }
  return status === 'PUBLISHED' ? { ...config, legacyUrl: null } : null;
}

export function storefrontOrigin(value = process.env.STOREFRONT_APP_URL) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost')) return url.origin;
  } catch {
    return null;
  }
  return null;
}
