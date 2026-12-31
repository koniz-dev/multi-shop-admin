'use server';

import { clerkClient } from '@clerk/nextjs/server';

import { findDemoUserId } from '@/lib/demo';

/** A ticket that signs the visitor in to the read-only demo account. It works once, for one minute. */
export async function createDemoTicket() {
  try {
    const userId = await findDemoUserId();
    if (!userId) return null;
    const clerk = await clerkClient();
    return (await clerk.signInTokens.createSignInToken({ userId, expiresInSeconds: 60 })).token;
  } catch (error) {
    console.error('[DEMO_SIGN_IN]', error);
    return null;
  }
}
