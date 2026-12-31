'use server';

import { currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { sendAccessEmail } from '@/lib/access-email';
import { createAccessRequest } from '@/lib/access-requests';
import { isDemoUser } from '@/lib/demo';

export async function submitAccessRequest(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect('/sign-in');
  if (await isDemoUser(user.id)) redirect('/');

  const address = user.primaryEmailAddress;
  if (address?.verification?.status !== 'verified') redirect('/requests?notice=verify-email');

  let notice: string;
  try {
    const result = await createAccessRequest(user.id, address.emailAddress, await getLocale(), formData);
    notice = result.notice;
    if (result.notice === 'submitted') {
      await sendAccessEmail(result.id, 'NEW_REQUEST').catch((error) => {
        console.error('[ACCESS_REQUEST_EMAIL]', error);
      });
    }
  } catch (error) {
    console.error('[ACCESS_REQUEST_SUBMIT]', error);
    notice = 'error';
  }
  redirect(`/requests?notice=${notice}`);
}
