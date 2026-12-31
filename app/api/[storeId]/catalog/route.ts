import { NextResponse } from 'next/server';

import prismadb from '@/lib/prismadb';
import { normalizeText, productWhere, searchWords } from '@/lib/search';
import { isPublicStore } from '@/lib/storefront-access';

const objectId = /^[a-f\d]{24}$/i;
const maxPageSize = 48;

const letterSizes = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];
function compareSizes(a: string, b: string) {
  const [i, j] = [letterSizes.indexOf(a.toUpperCase()), letterSizes.indexOf(b.toUpperCase())];
  if (i >= 0 && j >= 0) return i - j;
  if (i >= 0 || j >= 0) return i >= 0 ? -1 : 1;
  return a.localeCompare(b, undefined, { numeric: true });
}

/**
 * One page of what visitors can buy, with search, filters and sorting.
 * Filtering reads only a few fields of each product. Pictures and texts are loaded for the page itself.
 */
export async function GET(req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const headers = { 'Cache-Control': 'no-store' };
  try {
    if (!await isPublicStore(storeId)) return new NextResponse('Shop not found', { status: 404, headers });
    const search = new URL(req.url).searchParams;
    const categoryId = search.get('categoryId');
    if (categoryId && !objectId.test(categoryId)) return new NextResponse('Category not found', { status: 404, headers });
    const words = searchWords(search.get('q') ?? '');
    const pageSize = Math.min(Math.max(Number.parseInt(search.get('limit') ?? '', 10) || 24, 1), maxPageSize);

    const categories = words.length ? await prismadb.category.findMany({ where: { storeId }, select: { id: true, name: true } }) : [];
    const candidates = await prismadb.product.findMany({
      where: {
        storeId, status: 'active', category: { storeId },
        ...(categoryId ? { categoryId } : {}),
        ...(search.get('featured') === '1' ? { isFeatured: true } : {}),
        ...(objectId.test(search.get('exclude') ?? '') ? { id: { not: search.get('exclude')! } } : {}),
        AND: [productWhere(words, categories)],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true, name: true,
        variants: {
          where: { color: { storeId }, size: { storeId } },
          select: { price: true, stock: true, status: true, color: { select: { name: true, value: true } }, size: { select: { label: true } } },
        },
      },
    });
    const products = candidates.flatMap(({ variants, ...product }) => {
      // Something that is no longer sold still shows, marked as sold out.
      const active = variants.filter((variant) => variant.status === 'active');
      const listed = active.length ? active : variants;
      return listed.length ? [{ ...product, variants: listed }] : [];
    });

    const all = products.flatMap((product) => product.variants);
    const sizes = [...new Set(all.map((variant) => variant.size.label))].sort(compareSizes);
    const colors = [...new Map(all.map(({ color }) => [color.name, color.value]))].map(([name, value]) => ({ name, value }));
    // Ignore values the shop no longer has, so an old link never hides everything.
    const wantedSizes = search.getAll('size').filter((size) => sizes.includes(size));
    const wantedColors = search.getAll('color').filter((name) => colors.some((color) => color.name === name));
    const inStock = search.get('stock') === '1';

    const matches = products.flatMap(({ id, name, variants }) => {
      const prices = variants.filter((variant) =>
        (!wantedSizes.length || wantedSizes.includes(variant.size.label))
        && (!wantedColors.length || wantedColors.includes(variant.color.name))
        && (!inStock || (variant.status === 'active' && variant.stock > 0))).map(({ price }) => price);
      return prices.length ? [{ id, name: normalizeText(name), price: Math.min(...prices) }] : [];
    });
    const sort = search.get('sort');
    if (sort === 'price-asc') matches.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') matches.sort((a, b) => b.price - a.price);
    if (sort === 'name') matches.sort((a, b) => a.name.localeCompare(b.name));

    const pages = Math.max(Math.ceil(matches.length / pageSize), 1);
    const page = Math.min(Math.max(Number.parseInt(search.get('page') ?? '', 10) || 1, 1), pages);
    const ids = matches.slice((page - 1) * pageSize, page * pageSize).map(({ id }) => id);
    const found = ids.length ? await prismadb.product.findMany({
      where: { id: { in: ids }, storeId, status: 'active' },
      include: {
        category: true,
        variants: { where: { color: { storeId }, size: { storeId } }, include: { color: true, size: true, images: true } },
      },
    }) : [];
    const byId = new Map(found.map((product) => [product.id, product]));
    return NextResponse.json({
      products: ids.flatMap((id) => byId.get(id) ?? []),
      total: matches.length, page, pages, pageSize, sizes, colors,
    }, { headers });
  } catch (error) {
    console.error('[CATALOG_GET]', error);
    return new NextResponse('Internal error', { status: 500, headers });
  }
}
