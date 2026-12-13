import type { Metadata, Viewport } from 'next';
import { AppProvider, AppShell } from '@/components/app';
import { LangProvider } from '@/components/i18n';
import { serverLang } from '@/lib/lang.server';
import './globals.css';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await serverLang();
  return {
    metadataBase: new URL(site),
    title: { default: 'Matcha Rank', template: '%s · Matcha Rank' },
    description: t.meta.description,
    openGraph: { siteName: 'Matcha Rank', type: 'website', locale: lang === 'th' ? 'th_TH' : 'en_US' },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#0e110c' },
  ],
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const { lang } = await serverLang();
  return (
    <html lang={lang}>
      <body>
        <LangProvider lang={lang}>
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </LangProvider>
      </body>
    </html>
  );
}
