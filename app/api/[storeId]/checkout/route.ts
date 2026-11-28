import Stripe from 'stripe';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { stripe } from '@/lib/stripe';
import prismadb from '@/lib/prismadb';
import { isPublicStore } from '@/lib/storefront-access';
import { findPublicStorefront, storefrontOrigin, storefrontSlug } from '@/lib/storefront-config';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const objectId = z.string().regex(/^[a-f\d]{24}$/i).transform((id) => id.toLowerCase());
const checkoutInput = z.object({
  storefrontSlug: storefrontSlug.optional(),
  items: z.array(z.object({
    variantId: objectId,
    quantity: z.number().int().positive(),
  })).min(1),
});

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ storeId: string }> },
) {
  const params = await props.params;
  const shop = objectId.safeParse(params.storeId);
  const input = checkoutInput.safeParse(await req.json().catch(() => null));
  if (!shop.success || !input.success) {
    return new NextResponse('Invalid shop or checkout items', {
      status: 400,
      headers: corsHeaders,
    });
  }

  const storeId = shop.data;
  if (!(await isPublicStore(storeId))) {
    return new NextResponse('Shop not found', { status: 404, headers: corsHeaders });
  }

  let returnCart = `${process.env.FRONTEND_STORE_URL}/cart`;
  if (input.data.storefrontSlug) {
    const storefront = await findPublicStorefront(input.data.storefrontSlug);
    if (storefront?.store.id !== storeId) {
      return new NextResponse('Shop not found', { status: 404, headers: corsHeaders });
    }
    const origin = storefrontOrigin();
    if (!origin) {
      return new NextResponse('Storefront checkout is not configured', { status: 503, headers: corsHeaders });
    }
    returnCart = `${origin}/s/${storefront.slug}/cart`;
  }

  const items = new Map(input.data.items.map(({ variantId, quantity }) => [variantId, quantity]));
  if (items.size !== input.data.items.length) {
    return new NextResponse('Duplicate variants', { status: 400, headers: corsHeaders });
  }

  const variants = await prismadb.productVariant.findMany({
    where: {
      id: { in: [...items.keys()] },
      product: { storeId, category: { storeId } },
      color: { storeId },
      size: { storeId },
    },
    select: {
      id: true,
      price: true,
      product: { select: { name: true } },
    },
  });
  if (variants.length !== items.size) {
    return new NextResponse('Variant not found in shop', { status: 404, headers: corsHeaders });
  }

  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] =
    variants.map((v) => {
      return {
        quantity: items.get(v.id)!,
        price_data: {
          currency: 'USD',
          product_data: { name: v.product.name },
          unit_amount: Math.round(v.price * 100),
        },
      };
    });

  const order = await prismadb.order.create({
    data: {
      storeId,
      isPaid: false,
      orderItems: {
        create: variants.map(({ id }) => ({
          variant: { connect: { id } },
          quantity: items.get(id)!,
        })),
      },
    },
  });

  const session = await stripe.checkout.sessions.create({
    line_items,
    mode: 'payment',
    billing_address_collection: 'required',
    phone_number_collection: { enabled: true },
    success_url: `${returnCart}?success=1`,
    cancel_url: `${returnCart}?canceled=1`,
    metadata: { orderId: order.id },
  });

  return NextResponse.json({ url: session.url }, { headers: corsHeaders });
}
