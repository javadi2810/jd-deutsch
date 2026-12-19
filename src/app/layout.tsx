import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { FirebaseProvider } from '@/components/FirebaseProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PWAProvider } from '@/components/PWAProvider';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-de',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'JD Deutsch',
  description:
    'پلتفرم جامع یادگیری زبان آلمانی با کتابخانه مقیاس‌پذیر، فیلم و سریال، پادکست، فلش‌کارت SRS، آزمون و تحلیل کلمه‌به‌کلمه',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'JD Deutsch',
  },
  icons: {
    icon: '/icons/favicon.svg',
    apple: '/assets/icon-180.png',
  },
  openGraph: {
    title: 'JD Deutsch',
    description:
      'پلتفرم جامع یادگیری زبان آلمانی با کتابخانه مقیاس‌پذیر، فیلم و سریال، پادکست، فلش‌کارت SRS و تحلیل کلمه‌به‌کلمه',
    type: 'website',
    locale: 'fa_IR',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  themeColor: '#0c1021',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`dark ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="manifest" href="/manifest.json" crossOrigin="use-credentials" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="bg-[#f4f5fa] text-slate-900 dark:bg-[#0c1021] dark:text-slate-100 antialiased">
        <ErrorBoundary>
          <FirebaseProvider>
            {children}
            <PWAProvider />
          </FirebaseProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
