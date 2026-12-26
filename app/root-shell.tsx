import type { Metadata, Viewport } from 'next';
import { ThemeKeeper } from "@/components/theme-keeper";
import { UpgradeHost } from "@/components/upgrade";
import localFont from 'next/font/local';
import { onSale } from '@/lib/products';
import { site } from '@/lib/site';
import './globals.css';
import { VercelAnalytics } from '@/components/vercel-analytics';
import { Analytics as ProductAnalytics } from '@/components/analytics';
import { IndiaOffer } from '@/components/india-offer';
import { Snow } from '@/components/snow';
import type { Locale } from '@/lib/i18n';
// Self-hosted (SIL Open Font License) so builds work offline.
// Newsreader for headings, Instrument Sans for body text and buttons.
const newsreader = localFont({
  src: './fonts/Newsreader-Variable.woff2',
  variable: '--font-newsreader',
  weight: '200 800',
  display: 'swap',
});
const instrumentSans = localFont({
  src: './fonts/InstrumentSans-Variable.woff2',
  variable: '--font-instrument-sans',
  weight: '400 700',
  display: 'swap',
});

export const baseMetadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name}: Chrome screen recorder you pay for once`,
    template: `%s | ${site.name}`,
  },
  description:
    'Record your screen, camera and voice from Chrome and share the link the moment you stop. No video or time limits, no monthly bill. Videos stay in your Cloudflare.',
  applicationName: site.name,
  keywords: [
    'screen recorder',
    'Loom alternative',
    'Chrome screen recorder',
    'record screen and camera',
    'video messages',
    'Cloudflare',
  ],
  openGraph: {
    title: `${site.name}: Screen recording you own`,
    description:
      'Free forever, with no video limit and no time limit. Record from Chrome and share the link the moment you stop. Your videos live in your own Cloudflare.',
    url: site.url,
    siteName: site.name,
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name}: Screen recording you own`,
    description:
      'Free forever, with no video limit and no time limit. Record from Chrome and share the link the moment you stop. Your videos live in your own Cloudflare.',
    creator: '@Harshrwt27',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#080808' },
  ],
};

// Runs before paint so the saved or system theme never flashes the wrong colors. The choice is
// saved in localStorage and a cookie, so it sticks even where one of them is blocked; with
// neither, the system setting decides.
const themeScript = `(function(){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(t!=='light'&&t!=='dark'){var m=document.cookie.match(/(?:^|; )theme=(light|dark)/);t=m?m[1]:null}if(t!=='light'&&t!=='dark'){try{t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){t='light'}}document.documentElement.dataset.theme=t})()`;

// Keeps React from crashing when the browser translates the page (Chrome's "Translate to …"
// wraps text in <font> tags behind React's back; React then tries to remove or insert next to
// nodes that have moved and throws, which shows the "This page couldn't load" screen). With this,
// those calls are skipped instead; at worst a translated label waits for a reload to update.
// Must run before React starts, so it's inline in <head>.
const translateSafeScript = `(function(){if(typeof Node!=='function'||!Node.prototype)return;var rc=Node.prototype.removeChild;Node.prototype.removeChild=function(c){if(c.parentNode!==this)return c;return rc.apply(this,arguments)};var ib=Node.prototype.insertBefore;Node.prototype.insertBefore=function(n,r){if(r&&r.parentNode!==this)return n;return ib.apply(this,arguments)}})()`;

/**
 * The <html> document shared by both root layouts: app/(main) for English and app/[locale] for
 * the other languages. Two root layouts so each page's <html lang> matches its language.
 */
export function RootShell({ lang, locale = 'en', children }: { lang: string; locale?: Locale; children: React.ReactNode }) {
  return (
    <html
      lang={lang}
      className={`${newsreader.variable} ${instrumentSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: translateSafeScript }} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          defer
          src='https://www.ship-or-die.com/hackathon/verify.js'
          data-site='51d2b380fa65d16d069980006f34193a0c06d9e5'
        ></script>
      </head>
      <body className='min-h-screen bg-canvas text-text'>
        <ThemeKeeper />
        <UpgradeHost business={onSale('business')} />
        {children}
        <VercelAnalytics />
        <ProductAnalytics locale={locale} />
        <IndiaOffer />
        <Snow />
      </body>
    </html>
  );
}
