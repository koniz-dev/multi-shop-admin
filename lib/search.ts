import type { Prisma } from '@prisma/client';

/** "ao thun" should find "Áo thun". Keep in step with scripts/backfill-search.mjs. */
export const normalizeText = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

export const productSearchText = (name: string) => normalizeText(name);

export function orderSearchText(order: {
  id: string;
  customerName?: string | null;
  customerEmail?: string | null;
  phone?: string | null;
  address?: string | null;
  trackingCode?: string | null;
  orderItems: { productName: string | null }[];
}) {
  return normalizeText([
    order.id, ...order.orderItems.map((item) => item.productName),
    order.customerName, order.customerEmail, order.phone, order.address, order.trackingCode,
  ].filter(Boolean).join(' '));
}

export const searchWords = (query: string) => normalizeText(query.slice(0, 100)).split(' ').filter(Boolean).slice(0, 8);

/** Every word has to appear, in any order. Prisma passes the text to MongoDB as a pattern, so signs like "." are escaped. */
export const hasWords = (words: string[]) => words.map((word) => ({ searchText: { contains: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') } }));

/** Products whose name, or whose category's name, holds every word. */
export function productWhere(words: string[], categories: { id: string; name: string }[]): Prisma.ProductWhereInput {
  if (!words.length) return {};
  const matching = categories.filter(({ name }) => {
    const text = normalizeText(name);
    return words.every((word) => text.includes(word));
  }).map(({ id }) => id);
  return { OR: [{ AND: hasWords(words) }, ...(matching.length ? [{ categoryId: { in: matching } }] : [])] };
}
