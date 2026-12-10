import type { Metadata, Viewport } from 'next';
import { Anton, Great_Vibes, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { EVENT_CONFIG } from '@/config/event';
import './globals.css';

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const greatVibes = Great_Vibes({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-script',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: `${EVENT_CONFIG.shortOrg} Award Night & After Party — Free Student Pass`,
  description: `Register for your free digital pass to the ${EVENT_CONFIG.fullOrg} (${EVENT_CONFIG.shortOrg}) Award Night & After Party on ${EVENT_CONFIG.dateLabel} at ${EVENT_CONFIG.venue}, ${EVENT_CONFIG.time}.`,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#090504',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${greatVibes.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
