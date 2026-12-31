import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';

export const platformAdminIds = () => (process.env.PLATFORM_ADMIN_USER_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean);

export async function requirePlatformAdmin() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  if (!platformAdminIds().includes(userId)) notFound();

  return userId;
}
