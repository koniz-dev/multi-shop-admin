export const locales = ['vi', 'en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'vi';
export const localeCookie = 'NEXT_LOCALE';
export const timeZone = 'Asia/Ho_Chi_Minh';

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}

export function preferredLocale(acceptLanguage: string | null): Locale {
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((entry) => {
      const [tag, ...params] = entry.trim().toLowerCase().split(';');
      const q = params.find((param) => param.trim().startsWith('q='));
      return { language: tag.split('-')[0], q: q ? Number(q.trim().slice(2)) || 0 : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return ranked.map(({ language }) => language).find(isLocale) ?? defaultLocale;
}
