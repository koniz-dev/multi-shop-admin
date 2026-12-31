import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import { formats } from './formats';
import { isLocale, localeCookie, preferredLocale, timeZone } from './config';

export default getRequestConfig(async () => {
  const saved = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(saved) ? saved : preferredLocale((await headers()).get('accept-language'));
  return {
    locale,
    timeZone,
    formats,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
