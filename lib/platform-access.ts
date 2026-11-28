import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';

export async function requirePlatformAdmin() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const admins = process.env.PLATFORM_ADMIN_USER_IDS?.split(',').map((id) => id.trim());
  if (!admins?.includes(userId)) notFound();

  return userId;
}
