import Link from "next/link";
import { Icon, type IconName } from "@/components/app/icon";
import { LogoMark } from "@/components/ui";
import { site } from "@/lib/site";

// Pages with one thing to do: sign in, join a team, connect an app, activate a license. No menus,
// one column, the logo at the top left.

export function FocusPage({ right, foot = true, wide = false, notice, children }: { right?: React.ReactNode; foot?: boolean; /** Text on the left, a video on the right (setup). */ wide?: boolean; notice?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-ui="app" className="flex min-h-dvh flex-col">
      <header className="flex min-h-[72px] shrink-0 items-center gap-3 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-base font-semibold">
          <LogoMark className="size-7" />
          {site.name}
        </Link>
        <span className="flex-1" />
        {right}
      </header>
      {notice}
      {wide ? (
        <main className="flex flex-1 items-center px-5 pb-12 pt-4 sm:px-12">{children}</main>
      ) : (
        <main className="flex flex-1 items-center justify-center px-5 pb-24 pt-6">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
      )}
      {foot && (
        <footer className="flex justify-center gap-5 px-5 pb-7 text-small text-faint">
          <Link href="/terms" className="hover:text-text">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-text">
            Privacy
          </Link>
          <Link href="/support" className="hover:text-text">
            Help
          </Link>
        </footer>
      )}
    </div>
  );
}

/** What this page is, and a line about it. */
export function FocusHead({ icon, tone = "plain", busy = false, title, children }: { icon?: IconName; tone?: "plain" | "ok"; busy?: boolean; title: string; children?: React.ReactNode }) {
  return (
    <>
      {icon && (
        <span className={`mb-6 grid size-12 place-items-center rounded-card bg-sunken ${tone === "ok" ? "text-success" : "text-muted"}`}>
          <Icon name={icon} size={busy || tone === "ok" ? 24 : 22} className={busy ? "animate-spin" : ""} />
        </span>
      )}
      <h1 className="text-pretty text-display">{title}</h1>
      {children && <div className="mt-2 text-pretty text-muted">{children}</div>}
    </>
  );
}

/** Something went wrong, right where it did. */
export function Problem({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-small text-danger">
      <Icon name="circle-alert" size={15} className="mt-px" />
      <span>{children}</span>
    </p>
  );
}
