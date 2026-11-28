import { NextResponse } from 'next/server';

import { hasApiScope } from '@/lib/api-credentials';
import { startCheckout } from '@/lib/checkout';

const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  if (!await hasApiScope(req, storeId, 'CHECKOUT_CREATE')) return new NextResponse('Forbidden', { status: 403, headers });
  return startCheckout(req, storeId, headers);
}
