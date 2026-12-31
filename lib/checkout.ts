import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { isLocale, type Locale, locales } from '@/i18n/config';
import { discountCode, discountStatus, discountTerms } from '@/lib/discounts';
import { mailLanguage } from '@/lib/mailer';
import { priceOrder } from '@/lib/pricing';
import prismadb from '@/lib/prismadb';
import { orderSearchText } from '@/lib/search';
import { stripe } from '@/lib/stripe';
import { reconcileExpiredReservations } from '@/lib/stripe-fulfillment';
import { isPublicStore } from '@/lib/storefront-access';
import { findPublicStorefront, storefrontOrigin, storefrontSlug } from '@/lib/storefront-config';
import { transaction } from '@/lib/transaction';

const objectId = z.string().regex(/^[a-f\d]{24}$/i).transform((id) => id.toLowerCase());
const checkoutKey = z.string().regex(/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i);
const checkoutInput = z.object({
  storefrontSlug: storefrontSlug.optional(),
  locale: z.enum(locales).optional(),
  discountCode: z.string().max(100).optional(),
  items: z.array(z.object({
    variantId: objectId,
    quantity: z.number().int().min(1).max(999),
  })).min(1).max(100),
});
const includeOrder = { order: { include: { orderItems: { orderBy: { variantId: 'asc' } } } } } as const;
const pendingMs = 35 * 60_000;

class CheckoutError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function checkoutReturnPath(storeId: string, slug?: string) {
  if (slug) {
    const config = await findPublicStorefront(slug);
    if (config?.store.id !== storeId) throw new CheckoutError(404, 'Shop not found');
    const origin = storefrontOrigin();
    if (origin) return `${origin}/s/${config.slug}/cart`;
  } else {
    const pilot = await prismadb.storefrontConfig.findUnique({
      where: { storeId },
      select: { legacyUrl: true, pilotRoute: true },
    });
    if (pilot?.pilotRoute) {
      const origin = pilot.legacyUrl && storefrontOrigin(pilot.legacyUrl);
      if (!origin) throw new CheckoutError(503, 'Legacy checkout return URL is not configured');
      return `${origin}/cart`;
    }
    const value = process.env.FRONTEND_STORE_URL;
    if (value) {
      try {
        const url = new URL(value);
        const trustedProtocol = url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost');
        if (trustedProtocol && !url.username && !url.password && !url.search && !url.hash) {
          return `${url.origin}${url.pathname.replace(/\/+$/, '')}/cart`;
        }
      } catch {
        // An invalid deployment URL must fail before stock is reserved.
      }
    }
  }
  throw new CheckoutError(503, 'Checkout return URL is not configured');
}

async function reserveCheckout(storeId: string, requestKey: string, fingerprint: string, returnCart: string,
  items: Map<string, number>, locale?: Locale, code?: string) {
  try {
    return await transaction(async (tx) => {
      const existing = await tx.checkoutReservation.findUnique({ where: { requestKey }, include: includeOrder });
      if (existing) return existing;

      const variants = await tx.productVariant.findMany({
        where: {
          id: { in: [...items.keys()] },
          product: { storeId, category: { storeId }, status: 'active' },
          color: { storeId },
          size: { storeId },
          status: 'active',
        },
        select: { id: true, price: true, productId: true, product: { select: { name: true } } },
        orderBy: { id: 'asc' },
      });
      if (variants.length !== items.size) throw new CheckoutError(409, 'One or more items are unavailable');
      const orderItems = variants.map((variant) => ({
        variantId: variant.id,
        quantity: items.get(variant.id)!,
        unitAmount: Math.round(variant.price * 100),
        productName: variant.product.name,
      }));
      const store = await tx.store.findUniqueOrThrow({
        where: { id: storeId }, select: { shippingFee: true, freeShippingFrom: true },
      });
      const discount = code ? await tx.discount.findUnique({ where: { storeId_code: { storeId, code } } }) : null;
      const { total: amount, shippingAmount, discountAmount } = priceOrder(
        orderItems.reduce((sum, item) => sum + item.quantity * item.unitAmount, 0),
        { fee: store.shippingFee ?? 0, freeFrom: store.freeShippingFrom },
        discount && discountTerms(discount),
      );
      if (code) {
        if (!discount || discountStatus(discount) !== 'active' || !discountAmount) throw new CheckoutError(409, 'Discount does not apply');
        // Checking the count again keeps two buyers from sharing the last use.
        const used = await tx.discount.updateMany({ where: { id: discount.id, used: discount.used }, data: { used: { increment: 1 } } });
        if (!used.count) throw new CheckoutError(409, 'Discount does not apply');
      }
      if (orderItems.some(({ unitAmount }) => !Number.isSafeInteger(unitAmount) || unitAmount < 0)
        || (amount > 0 && amount < 50) || amount > 99_999_999) {
        throw new CheckoutError(400, 'Unsupported checkout amount');
      }

      for (const [index, item] of orderItems.entries()) {
        const variant = variants[index];
        const claimed = await tx.productVariant.updateMany({
          where: { id: item.variantId, productId: variant.productId, status: 'active', price: variant.price, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (!claimed.count) throw new CheckoutError(409, 'One or more items are out of stock');
      }
      const order = await tx.order.create({
        data: { storeId, locale, orderItems: { create: orderItems } },
        select: { id: true, orderItems: { select: { productName: true } } },
      });
      await tx.order.update({ where: { id: order.id }, data: { searchText: orderSearchText(order) } });
      const expiresAt = new Date(Date.now() + pendingMs);
      return tx.checkoutReservation.create({
        data: { storeId, orderId: order.id, requestKey, fingerprint, returnCart, amount,
          shippingAmount, discountAmount, discountCode: discount?.code, discountId: discount?.id,
          expiresAt, reconcileAt: expiresAt },
        include: includeOrder,
      });
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    const existing = await prismadb.checkoutReservation.findUnique({ where: { requestKey }, include: includeOrder });
    if (!existing) throw error;
    return existing;
  }
}

/** Shows the discount as its own line on Stripe. Each coupon works for one checkout only. */
async function stripeCoupon(reservation: { id: string; discountAmount: number | null; discountCode: string | null }) {
  if (!reservation.discountAmount) return null;
  const coupon = await stripe.coupons.create({
    amount_off: reservation.discountAmount,
    currency: 'usd',
    duration: 'once',
    max_redemptions: 1,
    name: reservation.discountCode ?? undefined,
    metadata: { reservationId: reservation.id },
  }, { idempotencyKey: `coupon:${reservation.id}`, timeout: 10_000, maxNetworkRetries: 1 });
  return coupon.id;
}

export async function startCheckout(req: Request, requestedStoreId: string, headers: HeadersInit = {}) {
  try {
    const shop = objectId.safeParse(requestedStoreId);
    const input = checkoutInput.safeParse(await req.json().catch(() => null));
    const idempotencyKey = checkoutKey.safeParse(req.headers.get('Idempotency-Key') ?? randomUUID());
    if (!shop.success || !input.success || !idempotencyKey.success) throw new CheckoutError(400, 'Invalid shop or checkout items');

    // Any text the buyer types is allowed in. Only a code that could exist is looked up.
    const typedCode = input.data.discountCode?.trim();
    const code = typedCode ? discountCode.safeParse(typedCode) : null;
    if (code && !code.success) throw new CheckoutError(409, 'Discount does not apply');

    const storeId = shop.data;
    if (!await isPublicStore(storeId)) throw new CheckoutError(404, 'Shop not found');
    const returnCart = await checkoutReturnPath(storeId, input.data.storefrontSlug);
    const sorted = [...input.data.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
    const items = new Map(sorted.map(({ variantId, quantity }) => [variantId, quantity]));
    if (sorted.length !== items.size) throw new CheckoutError(400, 'Duplicate variants');

    await reconcileExpiredReservations(storeId);
    const requestKey = `${storeId}:${idempotencyKey.data.toLowerCase()}`;
    const fingerprint = createHash('sha256').update(JSON.stringify([returnCart, sorted, ...(code ? [code.data] : [])])).digest('hex');
    const reservation = await reserveCheckout(storeId, requestKey, fingerprint, returnCart, items, input.data.locale, code?.data);
    if (reservation.fingerprint !== fingerprint) throw new CheckoutError(409, 'Checkout request changed');
    if (reservation.state !== 'RESERVED' || reservation.expiresAt.getTime() <= Date.now()) {
      throw new CheckoutError(409, 'Checkout session is closed. Start a new checkout.');
    }
    if (!reservation.stripeSessionId && reservation.expiresAt.getTime() - Date.now() < 30 * 60_000 + 1_000) {
      throw new CheckoutError(409, 'Checkout session could not be opened. Start a new checkout.');
    }

    const coupon = reservation.stripeSessionId ? null : await stripeCoupon(reservation);
    const session = reservation.stripeSessionId
      ? await stripe.checkout.sessions.retrieve(reservation.stripeSessionId, { timeout: 10_000, maxNetworkRetries: 1 })
      : await stripe.checkout.sessions.create({
          mode: 'payment',
          // Read back from the order so a retry sends Stripe the same request.
          ...(isLocale(reservation.order.locale) ? { locale: reservation.order.locale } : {}),
          adaptive_pricing: { enabled: false },
          line_items: reservation.order.orderItems.map((item) => ({
            quantity: item.quantity,
            price_data: {
              currency: 'usd',
              product_data: { name: item.productName! },
              unit_amount: item.unitAmount!,
            },
          })),
          ...(coupon ? { discounts: [{ coupon }] } : {}),
          ...(reservation.shippingAmount ? {
            shipping_options: [{
              shipping_rate_data: {
                type: 'fixed_amount',
                display_name: mailLanguage(reservation.order.locale).t('order.shipping'),
                fixed_amount: { amount: reservation.shippingAmount, currency: 'usd' },
              },
            }],
          } : {}),
          expires_at: Math.floor(reservation.expiresAt.getTime() / 1000),
          billing_address_collection: 'required',
          phone_number_collection: { enabled: true },
          success_url: `${reservation.returnCart}?success=1&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${reservation.returnCart}?canceled=1`,
          client_reference_id: reservation.orderId,
          metadata: { orderId: reservation.orderId, storeId, reservationId: reservation.id },
        }, { idempotencyKey: `checkout:${reservation.id}`, timeout: 10_000, maxNetworkRetries: 1 });
    if (session.status !== 'open' || !session.url) throw new CheckoutError(409, 'Checkout session is closed');
    if (session.currency !== 'usd' || session.amount_total !== reservation.amount) {
      throw new Error(`Stripe Checkout amount does not match reservation ${reservation.id}`);
    }

    const attached = await prismadb.checkoutReservation.updateMany({
      where: {
        id: reservation.id, state: 'RESERVED',
        OR: [{ stripeSessionId: session.id }, { stripeSessionId: null }, { stripeSessionId: { isSet: false } }],
      },
      data: { stripeSessionId: session.id },
    });
    if (!attached.count) throw new CheckoutError(409, 'Checkout session is closed');
    return NextResponse.json({ url: session.url, sessionId: session.id }, { headers });
  } catch (error) {
    if (error instanceof CheckoutError) return new NextResponse(error.message, { status: error.status, headers });
    console.error('[CHECKOUT]', error);
    return new NextResponse('Checkout is temporarily unavailable', { status: 503, headers });
  }
}
