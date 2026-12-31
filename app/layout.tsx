import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Be_Vietnam_Pro } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { enUS, viVN } from '@clerk/localizations';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import './globals.css';
import { ThemeProvider } from '@/providers/theme-provider';
import { ToastProvider } from '@/providers/toast-provider';

const font = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return { title: { default: t('name'), template: `%s · ${t('name')}` }, description: t('description') };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={font.variable} suppressHydrationWarning>
      <body>
        <ClerkProvider
          afterSignOutUrl="/"
          localization={locale === 'vi' ? viVN : enUS}
          appearance={{
            variables: {
              colorPrimary: 'var(--primary)',
              colorPrimaryForeground: 'var(--primary-foreground)',
              colorBackground: 'var(--card)',
              colorForeground: 'var(--foreground)',
              colorMutedForeground: 'var(--muted-foreground)',
              colorInput: 'var(--card)',
              colorInputForeground: 'var(--foreground)',
              colorNeutral: 'var(--foreground)',
              colorDanger: 'var(--destructive)',
              fontFamily: 'inherit',
              borderRadius: 'var(--radius)',
            },
          }}
        >
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <NextIntlClientProvider>
              <ToastProvider />
              {children}
            </NextIntlClientProvider>
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
