import type { Metadata, Viewport } from 'next';
import { AppProvider, AppShell } from '@/components/app';
import './globals.css';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Matcha Rank', template: '%s · Matcha Rank' },
  description: 'รีวิวมัทฉะ จัด tier list และ Top 3 ของคุณ แล้วแชร์การ์ดไปอวดเพื่อนบน IG, Lemon8, LINE และ X',
  openGraph: { siteName: 'Matcha Rank', type: 'website', locale: 'th_TH' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ee' },
    { media: '(prefers-color-scheme: dark)', color: '#0e110c' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="th">
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
