import { adminRequire } from './env.mjs';

const { PrismaClient } = adminRequire('@prisma/client');
export const db = new PrismaClient();

const Stripe = adminRequire('stripe');
export const stripe = new (Stripe.default ?? Stripe)(process.env.STRIPE_API_KEY);
