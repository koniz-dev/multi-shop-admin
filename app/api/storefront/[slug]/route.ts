import { NextResponse } from 'next/server';

import { findPublicStorefront, storefrontSlug } from '@/lib/storefront-config';

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const storefront = storefrontSlug.safeParse(slug).success ? await findPublicStorefront(slug) : null;
  const headers = { 'Cache-Control': 'no-store' };
  if (!storefront) return new NextResponse('Shop not found', { status: 404, headers });

  return NextResponse.json({
    storeId: storefront.store.id,
    name: storefront.store.name,
    slug: storefront.slug,
    billboardId: storefront.billboardId,
  }, { headers });
}
