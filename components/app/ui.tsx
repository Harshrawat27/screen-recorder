import { Icon, type IconName } from "@/components/app/icon";

// The parts every app screen is built from (dashboard, settings, share pages, sign in). Pages use
// these instead of styling their own, so sizes, corners and spacing can't drift. The rules behind
// them are in BRAND.md, "The app". The public website uses components/ui.tsx.

type Variant = "primary" | "secondary" | "quiet" | "new" | "danger" | "danger-quiet";
type Size = "sm" | "md" | "lg";

// raised-*: the light and shade of a button that stands up a little. It's one block in app/globals.css.
const variants: Record<Variant, string> = {
  /** One per screen: what most people came to do. */
  primary: "raised-ink bg-brand text-on-brand hover:bg-brand-hover",
  secondary: "raised-line border border-line-strong bg-surface text-text hover:bg-sunken",
  /** Cancel, and small actions inside rows. */
  quiet: "text-text hover:bg-sunken",
  /** Dashed: makes something that isn't there yet. */
  new: "border-[1.5px] border-dashed border-control text-text hover:border-text hover:bg-sunken",
  /** Only inside a dialog that has said what will be lost. */
  danger: "raised-danger bg-danger text-on-danger hover:opacity-90",
  /** Opens that dialog. */
  "danger-quiet": "raised-line border border-line-strong bg-surface text-danger hover:bg-sunken",
};
const sizes: Record<Size, string> = {
  sm: "h-7 gap-1.5 rounded-[6px] px-2.5 text-small",
  md: "h-9 gap-2 rounded-control px-3.5 text-sm",
  lg: "h-11 gap-2 rounded-control px-[18px] text-sm",
};

export function btn(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-medium transition-colors duration-75 disabled:pointer-events-none disabled:opacity-45 aria-disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${extra}`;
}

/** A button that is only an icon. Always give it an aria-label. */
export function iconBtn(size: "sm" | "md" | "lg" = "md", extra = "") {
  const box = { sm: "size-7 rounded-[6px]", md: "size-9 rounded-control", lg: "size-11 rounded-control" }[size];
  return `relative inline-grid shrink-0 cursor-pointer place-items-center text-muted transition-colors duration-75 hover:bg-sunken hover:text-text disabled:pointer-events-none disabled:opacity-45 data-popup-open:bg-sunken data-popup-open:text-text ${box} ${extra}`;
}

/** Text fields. The label sits above (Field), help or an error below. */
export const input = (extra = "") =>
  `block h-9 w-full min-w-0 rounded-control border border-control bg-surface px-3 text-sm text-text outline-none! placeholder:text-faint focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger ${extra}`;

/** Radios and checkboxes, drawn by us so they look the same everywhere (the check mark is in globals.css). */
export const radio = "size-[18px] shrink-0 cursor-pointer appearance-none rounded-full border-[1.5px] border-control bg-surface checked:border-[5.5px] checked:border-brand";
export const checkbox = "tick size-[18px] shrink-0 cursor-pointer appearance-none rounded-[6px] border-[1.5px] border-control bg-surface checked:border-brand checked:bg-brand disabled:cursor-default disabled:opacity-45";

/** The orange dot. Only for: recording, unread, live, something that needs you. */
export const Light = ({ className = "" }: { className?: string }) => <i aria-hidden className={`light ${className}`} />;

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-[6px] bg-sunken px-[5px] py-px font-sans text-xs font-medium text-faint">{children}</kbd>;
}

// ---- People and places ------------------------------------------------------------------------

const faces = { xs: "size-5 text-[10px]", sm: "size-6 text-[11px]", md: "size-7 text-xs", lg: "size-9 text-sm", xl: "size-16 text-[22px]" } as const;
export type FaceSize = keyof typeof faces;

/** A person: always a circle, with their photo or first letter. */
export function Face({ name, image, size = "md", className = "" }: { name: string; image?: string | null; size?: FaceSize; className?: string }) {
  const box = `${faces[size]} shrink-0 rounded-full ${className}`;
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" referrerPolicy="no-referrer" className={`${box} bg-sunken object-cover`} />;
  }
  return (
    <span aria-hidden className={`${box} inline-grid place-items-center bg-sunken font-semibold text-text`}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

const marks = {
  sm: "size-5 rounded-[6px] text-[10px]",
  md: "size-7 rounded-[6px] text-xs",
  lg: "size-9 rounded-[6px] text-sm",
  xl: "size-14 rounded-card text-title",
  "2xl": "size-16 rounded-card text-[22px]",
} as const;

/** An organization: a rounded square, so people and places never look the same. Its logo, or first letter. */
export function OrgMark({ name, logo, size = "md", className = "" }: { name: string; logo?: string | null; size?: keyof typeof marks; className?: string }) {
  if (logo) {
    // All of the logo, on white (most are drawn for it), with a hairline so a white one has an edge.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt="" className={`${marks[size]} shrink-0 bg-white object-contain outline-1 -outline-offset-1 outline-black/8 dark:outline-white/10 ${className}`} />;
  }
  return (
    <span aria-hidden className={`${marks[size]} inline-grid shrink-0 place-items-center bg-brand font-semibold text-on-brand ${className}`}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

// ---- Rows, sections and groups ----------------------------------------------------------------

/** A titled part of a page. Inside settings its rows are open, with hairlines between them. */
export function Section({ title, note, right, id, children }: { title: string; note?: React.ReactNode; right?: React.ReactNode; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <header className="mb-3 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-heading">{title}</h2>
          {note && <p className="mt-0.5 text-pretty text-muted">{note}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

/** The rows of a section: open with hairlines (settings), or in a card. */
export function Rows({ card = false, children }: { card?: boolean; children: React.ReactNode }) {
  return <div className={card ? "divide-y divide-line rounded-card border border-line bg-canvas [&>*]:px-4" : "divide-y divide-line border-t border-line"}>{children}</div>;
}

/** One setting: its name and a short line on the left, the control on the right. */
export function Row({
  title,
  note,
  left,
  children,
  className = "",
}: {
  title: React.ReactNode;
  note?: React.ReactNode;
  left?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-h-16 flex-wrap items-center gap-x-4 gap-y-3 py-3.5 sm:flex-nowrap ${className}`}>
      {left}
      {/* On a phone the control moves under the words when they'd be squeezed. */}
      <div className="min-w-0 flex-1 basis-28 sm:basis-0">
        <div className="font-medium">{title}</div>
        {note && <div className="mt-px text-pretty text-small text-muted">{note}</div>}
      </div>
      {children && <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** More room under a row: a DNS record, a form. */
export function RowMore({ children }: { children: React.ReactNode }) {
  return <div className="border-0! mb-3.5 rounded-control bg-ground px-3.5 py-3">{children}</div>;
}

// ---- Small parts ------------------------------------------------------------------------------

export function Badge({ tone = "fill", icon, children }: { tone?: "fill" | "line" | "ok"; icon?: IconName; children: React.ReactNode }) {
  const look = {
    fill: "bg-sunken px-2 text-text",
    line: "px-2 text-muted ring-1 ring-inset ring-line-strong",
    ok: "text-success",
  }[tone];
  return (
    <span className={`inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] text-xs font-medium ${look}`}>
      {(icon || tone === "ok") && <Icon name={icon ?? "check"} size={14} />}
      {children}
    </span>
  );
}

/** Part of a whole: storage, an upload, a limit. Turns orange when it's about to run out, unless `calm`. */
export function Meter({ value, label, calm = false, className = "" }: { value: number; label: string; calm?: boolean; className?: string }) {
  const percent = Math.min(100, Math.max(0, value));
  return (
    <span role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} className={`block h-1.5 overflow-hidden rounded-full bg-sunken ${className}`}>
      <span className={`block h-full min-w-1 rounded-full ${percent >= 90 && !calm ? "bg-signal" : "bg-text"}`} style={{ width: `${percent}%` }} />
    </span>
  );
}

/** Something about this page, at its top. `live` when it needs the person now: one per screen. */
export function Notice({ live = false, icon, alert = false, action, children }: { live?: boolean; icon?: IconName; alert?: boolean; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div role={alert ? "alert" : "status"} className={`flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 rounded-card border py-2.5 pl-4 pr-3 ${live ? "border-transparent bg-signal-soft" : "border-line bg-ground"}`}>
      {live ? <Light className="mx-[3px]" /> : icon && <Icon name={icon} size={18} className="text-muted" />}
      <div className="min-w-0 flex-1 text-pretty">{children}</div>
      {action}
    </div>
  );
}

/** A page with nothing on it yet: what will be here, and the way to start. */
export function Empty({ icon, title, children, action, drop = false }: { icon: IconName; title: string; children?: React.ReactNode; action?: React.ReactNode; drop?: boolean }) {
  return (
    <div className={`mx-auto flex flex-col items-center px-6 text-center ${drop ? "mt-8 max-w-[560px] rounded-card border-[1.5px] border-dashed border-control py-14 lg:mt-14" : "max-w-[420px] py-16"}`}>
      <span className="grid size-12 place-items-center rounded-card bg-sunken text-muted">
        <Icon name={icon} size={22} />
      </span>
      <h2 className="mt-4 text-heading">{title}</h2>
      {children && <p className="mt-1 text-pretty text-muted">{children}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Label above, help or an error below. */
export function Field({ label, help, error, children }: { label: string; help?: React.ReactNode; error?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-small text-danger">
          {error}
        </span>
      ) : (
        help && <span className="mt-1.5 block text-small text-muted">{help}</span>
      )}
    </label>
  );
}

/** Changes how you see something (grid or list). Tabs change what you see. */
export function segment(on: boolean, extra = "") {
  return `inline-flex h-7 min-w-8 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-small font-medium ${on ? "bg-surface text-text shadow-[0_0_0_1px_var(--line),0_1px_2px_rgb(0_0_0/0.06)]" : "text-muted hover:text-text"} ${extra}`;
}
export const segments = "inline-flex shrink-0 rounded-control bg-sunken p-0.5";

export function tab(on: boolean) {
  return `-mb-px cursor-pointer whitespace-nowrap border-b-2 pb-2.5 font-medium transition-colors duration-75 ${on ? "border-text text-text" : "border-transparent text-muted hover:text-text"}`;
}
