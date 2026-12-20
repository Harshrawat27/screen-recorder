import Link from "next/link";
import { MobileMenu } from "@/components/mobile-menu";
import { WatchDemoButton } from "@/components/hero-video";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageMenu } from "@/components/language-menu";
import { LogoMark } from "@/components/ui";
import { site } from "@/lib/site";
import { MAC_DOWNLOAD_URL } from "@/lib/pricing";
import { type Locale, blogPath, localePath } from "@/lib/i18n";
import { homeCopy } from "@/lib/i18n/home";
import "./sky-hero.css";
import { IndiaBar } from "@/components/india-sale";
import { XmasBar } from "@/components/xmas-sale";

// A simple full-width navbar fixed to the top of the window: logo and links on the left,
// language, theme, sign in and the call to action on the right.
// (Roadmap, FAQ and the setup guide are linked from the footer.) "How it works" goes to the Instant mode section of the home page.
function navLinks(locale: Locale): { href: string; label: string; demo?: boolean }[] {
  const t = homeCopy(locale).nav;
  const home = localePath(locale, "/");
  return [
    { href: `${home === "/" ? "" : home}/#instant-mode`, label: t.how },
    { href: localePath(locale, "/pricing"), label: t.pricing },
    { href: blogPath(locale), label: t.blog },
  ];
}

/** A picture in public/ used as a mask, so it takes the text colour (with the theme and the button it's on). */
function MaskIcon({ src, className }: { src: string; className: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})`, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center", WebkitMaskPosition: "center" }}
    />
  );
}

/** The Apple icon on the Mac download buttons (public/apple.png). */
export const AppleIcon = ({ className = "size-4" }: { className?: string }) => <MaskIcon src="/apple.png" className={className} />;

/** The Chrome icon on the Chrome extension buttons (public/chrome.png). */
export const ChromeIcon = ({ className = "size-4" }: { className?: string }) => <MaskIcon src="/chrome.png" className={className} />;

/**
 * `mac`: the Mac app's page (/mac). The button on the right buys the Mac app.
 */
export function SiteNav({ locale = "en", mac }: { locale?: Locale; mac?: { buy: string } } = {}) {
  const t = homeCopy(locale).nav;
  const links = navLinks(locale);
  // Other languages have longer labels, so the full link row waits for wider screens.
  const wide = locale !== "en";
  return (
    // Fixed rather than sticky: some pages wrap the navbar in a box, where sticky would stop
    // working. The <header> keeps its height in the page so content starts below it.
    <header className="relative z-50 h-[calc(60px+var(--promo-h,0px))]">
      <div className="fixed inset-x-0 top-0 z-50 border-b border-line bg-canvas/85 backdrop-blur-md">
      {/* Visitors in India, during the sale: a bar above the links (adds --promo-h). */}
      <IndiaBar />
      {/* Everyone, until the end of December: the Christmas sale (on /mac, the Mac app's code). */}
      <XmasBar locale={locale} mac={Boolean(mac)} />
      <nav aria-label="Main" className="relative mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href={localePath(locale, "/")} className="flex items-center gap-2.5 font-semibold text-text">
            <LogoMark className="size-7" />
            <span className={`hidden text-[17px] tracking-[-0.01em] ${locale === "en" ? "min-[360px]:inline" : "min-[420px]:inline"}`}>{site.name}</span>
          </Link>

          <ul className={`hidden items-center gap-6 whitespace-nowrap text-[15px] text-muted ${wide ? "xl:flex" : "lg:flex"}`}>
            {links.map((link) => (
              <li key={link.href}>
                {link.demo ? (
                  <WatchDemoButton locale={locale} className="cursor-pointer transition-colors hover:text-text">{link.label}</WatchDemoButton>
                ) : (
                  <a href={link.href} className="transition-colors hover:text-text">
                    {link.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageMenu locale={locale} wide={wide} />
          <ThemeToggle />
          <MobileMenu links={links} chromeStoreUrl={site.chromeStoreUrl} labels={{ chrome: t.chrome, signIn: t.signIn, open: t.openMenu, close: t.closeMenu }} signInUntilMd={locale !== "en"} locale={locale} wide={wide} />
          <Link href="/login" className={`hidden whitespace-nowrap rounded-[10px] px-3 py-2 text-[15px] font-medium text-text hover:bg-sunken ${locale === "en" ? "sm:block" : "md:block"}`}>
            {t.signIn}
          </Link>
          {/* The Chrome extension first: Studio works right away; Instant mode leads to sign-up (/start). */}
          {mac ? (
            <a
              href={mac.buy}
              className="btn-primary inline-flex h-10 items-center whitespace-nowrap rounded-full bg-text px-5 text-sm font-semibold text-canvas transition-colors hover:bg-text/85"
            >
              Buy
            </a>
          ) : (
            <>
              {/* Secondary: the free Chrome extension. Primary: the Mac app. */}
              <a
                href={site.chromeStoreUrl}
                target="_blank"
                rel="noopener"
                className="hidden h-10 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-line bg-surface px-4 text-sm font-semibold text-text transition-colors hover:bg-sunken md:inline-flex"
              >
                <ChromeIcon className="size-[15px]" />
                {t.cta}
              </a>
              <a
                href={MAC_DOWNLOAD_URL}
                className="btn-primary inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-text px-4 text-sm font-semibold text-canvas transition-colors hover:bg-text/85"
              >
                <AppleIcon className="size-[15px] -mt-0.5" />
                {t.mac}
              </a>
            </>
          )}
        </div>
      </nav>
      </div>
    </header>
  );
}
