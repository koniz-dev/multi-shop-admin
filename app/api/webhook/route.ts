import type Stripe from 'stripe';
import { NextResponse } from 'next/server';

import { stripe } from '@/lib/stripe';
import { applyRefund } from '@/lib/refunds';
import { applyCheckoutSession } from '@/lib/stripe-fulfillment';

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new NextResponse('Webhook is not configured', { status: 503 });
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new NextResponse('Missing signature', { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new NextResponse('Invalid signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await applyCheckoutSession(event.data.object, 'PAID');
        break;
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed':
        await applyCheckoutSession(event.data.object, 'RELEASED');
        break;
      case 'refund.created':
      case 'refund.updated':
      case 'refund.failed':
        await applyRefund(event.data.object);
        break;
    }
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error('[STRIPE_WEBHOOK]', event.id, error);
    return new NextResponse('Webhook handling failed', { status: 500 });
  }
}
