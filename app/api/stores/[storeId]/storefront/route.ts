import { auth } from '@clerk/nextjs/server';
import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import prismadb from '@/lib/prismadb';
import { manageableStores } from '@/lib/store-access';
import { storefrontSlug } from '@/lib/storefront-config';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const settingsInput = z.object({
  slug: z.string().trim().toLowerCase().pipe(storefrontSlug),
  billboardId: objectId.nullable(),
  publish: z.boolean(),
});

class SlugAlreadyAssigned extends Error {}

export async function PUT(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { userId } = await auth();
  if (!userId) return new NextResponse('Unauthenticated', { status: 403 });

  const { storeId } = await params;
  if (!objectId.safeParse(storeId).success) return new NextResponse('Shop not found', { status: 404 });

  const input = settingsInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return new NextResponse('Invalid slug or banner', { status: 400 });

  const { slug, billboardId, publish } = input.data;
  try {
    return await prismadb.$transaction(async (tx) => {
      const store = await tx.store.findFirst({
        where: { id: storeId, ...manageableStores(userId) },
        select: { status: true, storefront: { select: { pilotRoute: true } } },
      });
      if (!store) return new NextResponse('Shop not found', { status: 404 });
      if (store.status === 'SUSPENDED') return new NextResponse('Shop is suspended', { status: 409 });
      if (publish && store.storefront?.pilotRoute === 'LEGACY') {
        return new NextResponse('Pilot routing is managed by the platform operator', { status: 409 });
      }

      if (billboardId && !await tx.billboard.findUnique({
        where: { id: billboardId, storeId },
        select: { id: true },
      })) return new NextResponse('Banner not found in this shop', { status: 400 });

      // Saving a slug for a legacy shop must leave its original API public.
      if (publish && store.status !== 'PUBLISHED') {
        await tx.store.update({ where: { id: storeId }, data: { status: 'PUBLISHED' } });
      }
      const config = await tx.storefrontConfig.upsert({
        where: { storeId },
        create: { storeId, slug, billboardId },
        update: { billboardId },
        select: { slug: true },
      });
      if (config.slug !== slug) throw new SlugAlreadyAssigned();
      return NextResponse.json({ slug });
    });
  } catch (error) {
    if (error instanceof SlugAlreadyAssigned) {
      return new NextResponse('The storefront slug is already assigned and cannot be changed', { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return new NextResponse('This slug is already in use or was saved concurrently', { status: 409 });
    }
    console.error('[STOREFRONT_SETTINGS]', error);
    return new NextResponse('Could not save storefront settings', { status: 500 });
  }
}
