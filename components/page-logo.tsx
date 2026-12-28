import { type PageColors, type PageLogo as Logo, logoSize, plateOn } from "@/lib/page-theme";

/**
 * A customer's own logo. `colors`: the page it's on; without them it's our theme, which is white or
 * nearly black as the viewer likes it. A logo that would get lost on it stands on a small plate.
 */
export function PageLogo({ logo, colors, box, className = "" }: { logo: Pick<Logo, "url" | "width" | "height" | "tones">; colors?: PageColors | null; box?: { width: number; height: number }; className?: string }) {
  const draw = (plate: string | null) => {
    const size = logoSize(logo, Boolean(plate), box);
    return (
      <span className={`inline-flex min-w-0 max-w-full items-center ${plate ? "rounded-[6px] px-2.5 py-1" : ""} ${className}`} style={plate ? { background: plate } : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
        <img src={logo.url} alt="Logo" {...size} style={size} className={`block object-contain ${logo.tones ? "" : "rounded-[6px]"}`} />
      </span>
    );
  };
  if (colors) return draw(plateOn(logo.tones, colors.background));
  const [light, dark] = [plateOn(logo.tones, "#ffffff"), plateOn(logo.tones, "#121212")];
  if (light === dark) return draw(light);
  return (
    <>
      <span className="contents dark:hidden">{draw(light)}</span>
      <span className="hidden dark:contents">{draw(dark)}</span>
    </>
  );
}
