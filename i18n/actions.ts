'use server';

import { cookies } from 'next/headers';

import { isLocale, localeCookie } from './config';

export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(localeCookie, locale, { path: '/', maxAge: 31_536_000, sameSite: 'lax' });
}
