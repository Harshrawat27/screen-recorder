import { HeroModes } from '@/components/hero-modes';
import { HeroShader } from '@/components/hero-shader';
import { ModeHeadline } from '@/components/mode-headline';
import { SendToComputer } from '@/components/send-to-computer';
import { SiteNav } from '@/components/site-nav';
import { site } from '@/lib/site';
import { buttonClass } from '@/components/ui';
import { type Locale, fill, localePath } from '@/lib/i18n';
import { homeCopy } from '@/lib/i18n/home';
import { MAC_DOWNLOAD_URL, TEAM_PRICE } from '@/lib/pricing';
import { AppleIcon, ChromeIcon } from '@/components/site-nav';
import './sky-hero.css';

// Cloudflare's mark (from Simple Icons, CC0), set in front of the first "Cloudflare" in a line.
function withCloudflareLogo(text: string) {
  const at = text.indexOf('Cloudflare');
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className='whitespace-nowrap font-medium text-text'>
        <svg viewBox='0 0 24 24' aria-hidden className='mr-1 inline-block size-[1.15em] -translate-y-[0.08em] align-middle' fill='#F38020'>
          <path d='M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727' />
        </svg>
        Cloudflare
      </span>
      {text.slice(at + 'Cloudflare'.length)}
    </>
  );
}

export function SkyHero({ price, locale = 'en' }: { price: number; locale?: Locale }) {
  const t = homeCopy(locale).hero;
  const pageUrl = `https://www.showthrough.com${locale === 'en' ? '/' : localePath(locale, '/')}`;
  return (
    <>
    <SiteNav locale={locale} />
    <section className='sky relative isolate overflow-hidden'>
      <HeroShader />

      <div className='relative mx-auto flex max-w-5xl flex-col items-center px-5 pt-8 text-center sm:px-8 sm:pt-28'>
        {/* Phones only: about half of visitors arrive on a phone, where Showthrough can't record. */}
        <SendToComputer url={pageUrl} note={t.phoneNote} send={t.phoneSend} copiedLabel={t.phoneCopied} shareText={t.phoneShareText} />
        <p
          className={
            locale === 'en'
              ? 'sky-glass inline-flex items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-3.5 pr-4 text-[13px] font-medium sm:text-sm'
              : 'sky-glass inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full py-1.5 pl-3.5 pr-4 text-[13px] font-medium sm:flex-nowrap sm:whitespace-nowrap sm:text-sm'
          }
        >
          <span className='live-dot' aria-hidden />
          <span className='font-semibold'>{t.pillLabel}</span>
          <span className='font-semibold'>{fill(t.pillPrice, { price })}</span>
          <span>
            <span className='hidden sm:inline'>{t.pillUpdates}</span>
            <span className='text-muted'>{fill(t.pillAfterMac, { team: TEAM_PRICE })}</span>
          </span>
        </p>

        <ModeHeadline h1={t.h1} joiner={t.joiner} modes={t.modes} />

        <p className='mt-7 max-w-[52ch] text-lg leading-relaxed text-muted'>{withCloudflareLogo(t.sub)}</p>

        <div className='mt-9 flex flex-wrap items-start justify-center gap-3'>
          {/* The Mac app first; the free Chrome extension beside it (Instant mode leads to sign-up, /start). */}
          <a href={MAC_DOWNLOAD_URL} className={buttonClass('primary', 'lg', 'gap-2 px-7')}>
            <AppleIcon className='size-[18px] -mt-0.5' />
            {homeCopy(locale).nav.mac}
          </a>
          <div className='flex flex-col items-center'>
            <a href={site.chromeStoreUrl} target='_blank' rel='noopener' className={buttonClass('secondary', 'lg', 'gap-2 px-7')}>
              <ChromeIcon className='size-[18px]' />
              {t.chromeButton}
            </a>
            <p className='mt-1.5 text-xs text-muted'>{t.chromeNote}</p>
          </div>
        </div>
        <p className='mt-5 text-sm font-medium text-text'>{t.freeLine}</p>
        {/* The most asked question on this page (most-opened FAQ). */}
        <p className='mt-1.5 text-sm text-muted'>
          {t.cfLine}
          <a href='#faq' className='underline underline-offset-2 hover:text-text'>
            {t.cfFaq}
          </a>
        </p>
      </div>

      <div className='relative mt-16 px-4 sm:mt-20 sm:px-8'>
        {/* English first: the mode tabs are still being worked out; other languages keep the plain demo. */}
        <HeroModes locale={locale} />
      </div>
    </section>
    </>
  );
}
