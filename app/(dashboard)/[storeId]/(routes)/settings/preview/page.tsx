import Image from 'next/image';
import Link from 'next/link';

import prismadb from '@/lib/prismadb';
import { requireManagedStore } from '@/lib/store-access';

export default async function StorefrontPreview({ params }: { params: Promise<{ storeId: string }> }) {
  const store = await requireManagedStore((await params).storeId);
  const [config, products] = await Promise.all([
    prismadb.storefrontConfig.findUnique({
      where: { storeId: store.id },
      select: { slug: true, billboardId: true },
    }),
    prismadb.product.findMany({
      where: { storeId: store.id, status: 'active', isFeatured: true, category: { storeId: store.id } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 24,
      select: {
        id: true,
        name: true,
        category: { select: { name: true } },
        variants: {
          where: { status: 'active', size: { storeId: store.id }, color: { storeId: store.id } },
          orderBy: [{ price: 'asc' }, { id: 'asc' }],
          take: 1,
          select: { images: { orderBy: { id: 'asc' }, take: 1, select: { url: true } } },
        },
      },
    }),
  ]);
  const banner = config?.billboardId
    ? await prismadb.billboard.findUnique({
        where: { id: config.billboardId, storeId: store.id },
        select: { label: true, imageUrl: true },
      })
    : null;

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <Link href={`/${store.id}/settings`} className="underline">Back to settings</Link>
      <h1 className="text-2xl font-bold">{store.name} · Storefront preview</h1>
      <p>Private preview of the saved banner and featured products.</p>
      {config && <p>Storefront path <code>/s/{config.slug}</code></p>}
      {banner && (
        <figure className="space-y-2">
          <div className="relative aspect-[3/1] overflow-hidden rounded-md">
            <Image src={banner.imageUrl} alt="" fill sizes="(max-width: 1024px) 100vw, 976px" className="object-cover" />
          </div>
          <figcaption>{banner.label}</figcaption>
        </figure>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Featured products</h2>
        {products.length === 0 ? <p>No active featured products.</p> : (
          <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {products.map((product) => {
              const image = product.variants[0]?.images[0]?.url;
              return (
                <li key={product.id} className="space-y-2 rounded-md border p-3">
                  {image && (
                    <div className="relative aspect-square overflow-hidden rounded-md">
                      <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, 320px" className="object-cover" />
                    </div>
                  )}
                  <Link href={`/${store.id}/products/${product.id}`} className="font-medium underline">{product.name}</Link>
                  <p className="text-sm text-muted-foreground">{product.category.name}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
