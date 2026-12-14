import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { I18nProvider } from '@/i18n';
import { translate, type Locale } from '@/i18n/core';
import './globals.css';

async function readLocale(): Promise<Locale> {
  const jar = await cookies();
  return jar.get('bunyan_locale')?.value === 'ar' ? 'ar' : 'en';
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await readLocale();
  return {
    title: { default: translate(locale, 'app.name'), template: `%s · ${translate(locale, 'app.name')}` },
    description: translate(locale, 'app.tagline'),
    icons: { icon: '/icon.svg' },
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await readLocale();
  const jar = await cookies();
  const mode = jar.get('bunyan_mode')?.value;
  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} data-mode={mode === 'light' || mode === 'dark' ? mode : undefined}>
      <body>
        <a className="skip-link" href="#main">
          {translate(locale, 'common.skip')}
        </a>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
