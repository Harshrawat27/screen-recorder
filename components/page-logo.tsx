import { Icon } from "@/components/app/icon";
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

const marks = { sm: { box: 16, className: "size-4 rounded-[4px] text-[9px]" }, badged: { box: 20, className: "size-5 rounded-[5px] text-[10px]" }, md: { box: 24, className: "size-6 rounded-[6px] text-xs" }, lg: { box: 36, className: "size-9 rounded-control text-sm" } };

/** A folder in a list: its logo, or our folder. A wide logo can't be read this small, so it's the folder's first letter. */
export function FolderMark({ name, logo, size = "sm" }: { name: string; logo?: Logo | null; size?: keyof typeof marks }) {
  const { box, className } = marks[size];
  if (!logo && size === "lg") {
    return (
      <span aria-hidden className={`${className} grid shrink-0 place-items-center bg-sunken`}>
        <Icon name="folder" size={18} />
      </span>
    );
  }
  if (!logo) return <Icon name="folder" size={box === 16 ? undefined : 18} />;
  if (logo.width > logo.height * 1.6) {
    return (
      <span aria-hidden className={`${className} grid shrink-0 place-items-center bg-brand font-semibold leading-none text-on-brand`}>
        {[...name.trim()][0]?.toUpperCase() ?? "?"}
      </span>
    );
  }
  const plates = [plateOn(logo.tones, "#ffffff"), plateOn(logo.tones, "#121212")];
  return (
    <span
      aria-hidden
      className={`${className} grid shrink-0 place-items-center overflow-hidden bg-[var(--light)] dark:bg-[var(--dark)]`}
      style={{ "--light": plates[0] ?? "transparent", "--dark": plates[1] ?? "transparent" } as React.CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
      <img src={logo.url} alt="" width={box} height={box} className={`size-full object-contain ${plates[0] || plates[1] ? "p-px" : ""}`} />
    </span>
  );
}
