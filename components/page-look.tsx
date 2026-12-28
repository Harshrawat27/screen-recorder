"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/app/icon";
import { type NewLogo, pageLogo, useLogoDrop, useLogoFile } from "@/components/app/logo";
import { btn, checkbox, iconBtn } from "@/components/app/ui";
import { PageLogo } from "@/components/page-logo";
import { LogoMark } from "@/components/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FIRST_COLORS, type LookChoice, OUR_LOOK, PARTS, type PageColors, type PageLogo as Logo, type PageLook, SHOT_PARTS, SHOW_ALL, type Show, choiceFor, followsAll, lookOn, schemeOf, themeVars } from "@/lib/page-theme";

// "Customize page": the logo, the colors and the parts of one video's page, with a small drawing of
// that page next to them. For whoever may change the video. Saved by /api/v/<space>/<id>/look; the
// page itself is painted on the server (app/(main)/v). A video in a folder starts with the folder's
// choices. The same fields are in "New folder" and "Folder settings" (components/folder-dialog.tsx).

/** A logo that's saved, or one that was just added and is saved together with the rest. */
export type DraftLogo = Omit<Logo, "id"> & { id: string | null; added?: NewLogo };
export type Draft = { logo: DraftLogo | null; own: boolean; colors: PageColors; show: Show };
type Settings = {
  choice: LookChoice;
  logo: Logo | null;
  /** What it follows, when it's in one. `colors`: the folder's own, also while its theme is ours. */
  folder: { id: string; name: string; look: PageLook; colors: PageColors | null } | null;
  logos: Logo[];
  organizationLogo: string | null;
};

const DEFAULT: Draft = { logo: null, own: false, colors: FIRST_COLORS, show: SHOW_ALL };
/** What the popup shows for a look. `spare`: the colors to start with while its theme is ours. */
export const draftOf = ({ logo, colors, show }: PageLook, spare: PageColors): Draft => ({ logo, own: Boolean(colors), colors: colors ?? spare, show });

export function PageLookDialog({ open, onClose, ...video }: { space: string; id: string; title: string | null; poster: string; shot: boolean; open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      {/* On a phone it's the whole screen, with its buttons at the bottom. */}
      <DialogContent flush className="max-w-[800px]! max-sm:h-dvh max-sm:max-h-none! max-sm:w-full! max-sm:max-w-none! max-sm:rounded-none!">
        {open && <Choices {...video} busy={busy} setBusy={setBusy} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

export const head = "shrink-0 px-6 pb-4 pt-5 max-sm:px-4 max-sm:pb-3.5 max-sm:pt-[18px]";
export const body = "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-1 max-sm:px-4 max-sm:pb-6";
export const foot = "flex shrink-0 items-center gap-2 px-6 pb-6 pt-5 max-sm:border-t max-sm:border-line max-sm:px-4 max-sm:pb-[max(12px,env(safe-area-inset-bottom))] max-sm:pt-3";

function Choices({ space, id, title, poster, shot, busy, setBusy, onClose }: { space: string; id: string; title: string | null; poster: string; shot: boolean; busy: boolean; setBusy: (busy: boolean) => void; onClose: () => void }) {
  const api = `/api/v/${space}/${id}/look`;
  const router = useRouter();
  const [now, setNow] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft>(DEFAULT);
  // What it follows, and what was saved when this opened. After Reset nothing is: all of it follows.
  const [base, setBase] = useState<Draft>(DEFAULT);
  const [before, setBefore] = useState<{ look: Draft; choice: LookChoice } | null>(null);
  // Whether their colors are worth keeping while our theme is on.
  const [mixed, setMixed] = useState(false);
  const [problem, setProblem] = useState("");
  const change = (patch: Partial<Draft>) => {
    setProblem("");
    setDraft((d) => ({ ...d, ...patch }));
  };

  useEffect(() => {
    let live = true;
    fetch(api, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Settings>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (!live) return;
        const { choice, logo, folder } = data;
        const follows = draftOf(folder?.look ?? OUR_LOOK, folder?.colors ?? FIRST_COLORS);
        const look = draftOf(lookOn(folder?.look ?? OUR_LOOK, choice, logo), choice.colors ?? follows.colors);
        setNow(data);
        setMixed(Boolean(choice.colors));
        setBase(follows);
        setBefore({ look, choice });
        setDraft(look);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [api]);

  // Closes once the page behind has its new look, so it never shows the old one again.
  const [refreshing, refresh] = useTransition();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved || refreshing) return;
    setBusy(false);
    onClose();
  }, [saved, refreshing, setBusy, onClose]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!now || busy) return;
    setBusy(true);
    setProblem("");
    try {
      const logo = await keepLogo(space, draft.logo);
      setDraft((d) => ({ ...d, logo }));
      const choice = choiceFor({ ...draft, logo }, base, before, mixed);
      const res = await fetch(api, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(choice) });
      await check(res);
      setSaved(true);
      refresh(() => router.refresh());
    } catch (err) {
      setBusy(false);
      if (err instanceof PlanNeeded) return onClose(); // the upgrade popup opens by itself
      setProblem((err as Error).message);
    }
  }

  const { over, area } = useLogoDrop((file) => dropped.current?.(file));
  const dropped = useRef<((file: File) => void) | null>(null);
  const heading = (
    <div className={head}>
      <DialogTitle>Customize page</DialogTitle>
      {title && <DialogDescription className="mt-0.5 truncate text-nowrap! pr-8">{title}</DialogDescription>}
    </div>
  );
  if (!now) {
    return (
      <>
        {heading}
        <div className={body} aria-busy={!failed}>
          {failed ? (
            <p role="alert" className="pb-6 text-muted">
              This didn&rsquo;t load. Close it and try again in a moment.
            </p>
          ) : (
            <LoadingFields heights={[64, 130, 128]} />
          )}
        </div>
      </>
    );
  }

  const parts = PARTS.filter((p) => !shot || SHOT_PARTS.includes(p.key));
  return (
    <form onSubmit={save} className="flex min-h-0 grow flex-col" {...area}>
      {heading}
      <div className={body}>
        <div className="grid items-start gap-8 pt-0.5 sm:grid-cols-[minmax(0,1fr)_288px]">
          <div className="flex min-w-0 flex-col gap-5">
            <LogoField logo={draft.logo} earlier={now.logos} organizationLogo={now.organizationLogo} over={over} takeRef={dropped} onChange={(logo) => change({ logo })} />
            <ThemeField
              draft={draft}
              onChange={(patch) => {
                if (patch.colors) setMixed(true);
                change(patch);
              }}
            />
            <ShowField parts={parts} show={draft.show} onChange={(show) => change({ show })} />
          </div>
          <PagePreview draft={draft} title={title} poster={poster} shot={shot} className="sm:sticky sm:top-0.5" />
        </div>
      </div>
      {problem && (
        <p role="alert" className="shrink-0 px-6 pt-4 text-small text-danger max-sm:px-4 max-sm:pb-3 max-sm:pt-0">
          {problem}
        </p>
      )}
      <div className={foot}>
        <button
          type="button"
          disabled={followsAll(choiceFor(draft, base, before, mixed)) || busy}
          onClick={() => {
            setMixed(false);
            setBefore(null);
            change(base);
          }}
          className={btn("quiet", "md", "-ml-3 mr-auto min-w-0 max-sm:h-11!")}
        >
          <Icon name="rotate-ccw" />
          <span className="truncate">{now.folder ? `Same as ${now.folder.name}` : "Reset"}</span>
        </button>
        <DialogClose disabled={busy} className={btn("quiet", "md", "max-sm:hidden!")}>
          Cancel
        </DialogClose>
        <button type="submit" disabled={busy} className={btn("primary", "md", "max-sm:h-11! max-sm:min-w-36")}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

export function LoadingFields({ heights }: { heights: number[] }) {
  return (
    <div className="grid gap-8 pb-6 sm:grid-cols-[minmax(0,1fr)_288px]">
      <div className="space-y-5">
        {heights.map((height) => (
          <div key={height} className="animate-pulse rounded-card bg-sunken" style={{ height }} />
        ))}
      </div>
      <div className="h-[254px] animate-pulse rounded-card bg-sunken" />
    </div>
  );
}

export class PlanNeeded extends Error {}
async function check(res: Response) {
  if (res.status === 402) throw new PlanNeeded();
  const data = (await res.json().catch(() => ({}))) as { error?: string; logo?: Logo };
  if (!res.ok) throw new Error(data.error ?? "Couldn’t save this. Try again in a moment.");
  return data;
}

/** Saves a logo that was just added. Its organization keeps it, to use again. */
export async function keepLogo(space: string, logo: DraftLogo | null): Promise<DraftLogo | null> {
  if (!logo?.added) return logo;
  const { blob, width, height, tones } = logo.added;
  const query = new URLSearchParams({ space, width: String(width), height: String(height), ...(tones && { tones: tones.join() }) });
  const saved = (await check(await fetch(`/api/page-logos?${query}`, { method: "POST", body: blob }))).logo;
  if (!saved) throw new Error("Couldn’t save this. Try again in a moment.");
  return saved;
}

const label = "mb-2 font-medium";

/** The logo: add one, change it, or press one that was used before. */
export function LogoField({
  logo,
  earlier,
  organizationLogo,
  over,
  takeRef,
  box,
  onChange,
}: {
  logo: DraftLogo | null;
  earlier: Logo[];
  /** The one from the organization's settings, offered until there are others. */
  organizationLogo: string | null;
  /** A file is being held over the popup. */
  over: boolean;
  /** Gets what's dropped anywhere in the popup. */
  takeRef: React.RefObject<((file: File) => void) | null>;
  /** How large the chosen one is drawn, where there's less room. */
  box?: { width: number; height: number };
  onChange: (logo: DraftLogo | null) => void;
}) {
  const [wrong, setWrong] = useState<{ file: string; text: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const made = useRef<string[]>([]);
  useEffect(() => () => made.current.forEach((url) => URL.revokeObjectURL(url)), []);

  async function add(file: Blob, name: string) {
    setOpening(true);
    setWrong(null);
    try {
      const added = await pageLogo(file);
      const url = URL.createObjectURL(added.blob);
      made.current.push(url);
      onChange({ id: null, url, width: added.width, height: added.height, tones: added.tones, added });
    } catch (err) {
      setWrong({ file: name, text: (err as Error).message });
    } finally {
      setOpening(false);
    }
  }
  const { pick, field } = useLogoFile((file) => add(file, file.name));
  useEffect(() => {
    takeRef.current = (file) => void add(file, file.name);
  });
  const fromOrganization = () =>
    fetch(organizationLogo!)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error())))
      .then((file) => add(file, "Your logo"))
      .catch(() => setWrong({ file: "Your logo", text: "We couldn’t open that picture. Try another one." }));

  const used = "grid h-9 min-w-9 cursor-pointer place-items-center overflow-hidden rounded-control p-1 ring-1 ring-inset ring-line transition-shadow duration-75 hover:ring-text";
  return (
    <div role="group" aria-label="Logo">
      <p className={label}>Logo</p>
      {wrong ? (
        <div className="flex items-center gap-3 rounded-card border border-line-strong p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-sunken text-muted">
            <Icon name="image-off" size={18} />
          </span>
          <p className="min-w-0 flex-1">
            <span className="block truncate font-medium">{wrong.file}</span>
            <span role="alert" className="block text-small text-danger">
              {wrong.text}
            </span>
          </p>
          <button type="button" onClick={pick} className={btn("secondary", "sm")}>
            Choose another
          </button>
          <button type="button" onClick={() => setWrong(null)} aria-label="Never mind" title="Never mind" className={iconBtn("sm", "-ml-2")}>
            <Icon name="x" />
          </button>
        </div>
      ) : logo ? (
        <div className="flex min-h-9 items-center gap-1">
          <PageLogo logo={logo} box={box} className="mr-2" />
          <button type="button" onClick={pick} disabled={opening} className={btn("secondary", "sm")}>
            {opening ? "Opening…" : "Change"}
          </button>
          <button type="button" onClick={() => onChange(null)} aria-label="Remove the logo" title="Remove the logo" className={iconBtn("sm")}>
            <Icon name="x" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={pick} disabled={opening} className={btn("new", "md", over ? "border-text bg-sunken" : "")}>
            <Icon name="plus" className="-ml-0.5" />
            {opening ? "Opening…" : over ? "Drop it here" : "Add a logo"}
          </button>
          {earlier.map((one) => (
            <button key={one.id} type="button" onClick={() => onChange(one)} aria-label="Use this logo again" title="Use this logo again" className={used}>
              <PageLogo logo={one} box={{ width: 88, height: 28 }} />
            </button>
          ))}
          {!earlier.length && organizationLogo && (
            <button type="button" onClick={fromOrganization} aria-label="Use your organization’s logo" title="Use your organization’s logo" className={used}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={organizationLogo} alt="" className="block h-7 w-auto max-w-[88px] rounded-[6px] object-contain" />
            </button>
          )}
        </div>
      )}
      {field}
    </div>
  );
}

const bar = "block h-[5px] rounded-full bg-[color-mix(in_srgb,var(--text)_40%,transparent)]";

/** Our theme, or a background and a button color of their own. */
export function ThemeField({ draft, name = "Theme", onChange }: { draft: Draft; name?: string; onChange: (patch: Partial<Draft>) => void }) {
  const { logo, own, colors } = draft;
  const card = (mine: boolean, title: string, mark: React.ReactNode) => (
    <label className="min-w-0 cursor-pointer">
      <input type="radio" name="page-theme" checked={own === mine} onChange={() => onChange({ own: mine })} className="peer sr-only" />
      <span
        aria-hidden
        style={mine ? { ...themeVars(colors), colorScheme: schemeOf(colors) } : undefined}
        className="flex h-14 items-center gap-2 rounded-control bg-canvas px-3 text-text shadow-[inset_0_0_0_1px_var(--line-strong)] outline-offset-2 peer-checked:outline-2 peer-checked:outline-[var(--ring)] peer-focus-visible:outline-3"
      >
        {mark}
        <span className={`${bar} w-11`} />
        <span className="ml-auto h-4 w-9 rounded-[5px] bg-brand" />
      </span>
      <span className="mt-2 block peer-checked:font-medium">{title}</span>
    </label>
  );
  const well = (key: keyof PageColors, title: string) => (
    <label className="flex h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-control border border-line-strong pl-2 pr-3 transition-colors duration-75 focus-within:border-text focus-within:ring-1 focus-within:ring-text hover:bg-sunken">
      <input
        type="color"
        value={colors[key]}
        onChange={(e) => onChange({ colors: { ...colors, [key]: e.target.value.toLowerCase() } })}
        className="size-7 shrink-0 cursor-pointer appearance-none rounded-[6px] border-0 bg-transparent p-0 outline-none! [&::-moz-color-swatch]:rounded-[6px] [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-[6px] [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)]"
      />
      <span className="truncate">{title}</span>
    </label>
  );
  return (
    <div role="radiogroup" aria-label={name} className="[--ring:var(--text)]">
      <p className={label}>{name}</p>
      <div className="grid grid-cols-2 gap-3">
        {card(false, "Showthrough", <LogoMark className="size-5" />)}
        {card(true, "Your own", logo && <PageLogo logo={logo} colors={colors} box={{ width: 60, height: 20 }} />)}
      </div>
      {own && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {well("background", "Background")}
          {well("button", "Buttons")}
        </div>
      )}
    </div>
  );
}

/** What's on the page. */
export function ShowField({ parts, show, name = "Show", onChange }: { parts: readonly (typeof PARTS)[number][]; show: Show; name?: string; onChange: (show: Show) => void }) {
  return (
    <div role="group" aria-label={name}>
      <p className="mb-1 font-medium">{name}</p>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {parts.map(({ key, name }) => (
          <label key={key} className="flex h-9 cursor-pointer items-center gap-3 max-sm:h-11">
            <input type="checkbox" checked={show[key]} onChange={(e) => onChange({ ...show, [key]: e.target.checked })} className={checkbox} />
            {name}
          </label>
        ))}
      </div>
    </div>
  );
}

const Line = ({ width, className = "" }: { width: string; className?: string }) => (
  <span className={`block h-1 rounded-full bg-[color-mix(in_srgb,var(--text)_24%,transparent)] ${className}`} style={{ width }} />
);
const CUTS = "linear-gradient(90deg,#000 22%,transparent 22% 23%,#000 23% 47%,transparent 47% 48%,#000 48% 74%,transparent 74% 75%,#000 75%)";

/** A small drawing of the page, as it will be. */
export function PagePreview({ draft, title, poster, shot, className = "" }: { draft: Draft; title: string | null; /** Null: any video of a folder. */ poster: string | null; shot: boolean; className?: string }) {
  const { logo, own, colors, show } = draft;
  const [transcript, chapters] = [show.transcript && !shot, show.chapters && !shot];
  const panel = show.comments || transcript || chapters;
  const button = <span className="h-3.5 w-[46px] rounded-[4px] bg-brand shadow-[0_0_0_1px_color-mix(in_srgb,var(--text)_14%,transparent)]" />;
  const buttons = (
    <>
      {button}
      <span className="h-3.5 w-[46px] rounded-[4px] shadow-[inset_0_0_0_1px_var(--line-strong)]" />
    </>
  );
  const name = <span className="truncate font-medium">{title ?? (shot ? "Screenshot" : "Recording")}</span>;
  return (
    <div
      role="img"
      aria-label="The page, small"
      style={own ? { ...themeVars(colors), colorScheme: schemeOf(colors) } : undefined}
      className={`flex min-h-[254px] select-none flex-col overflow-hidden rounded-card bg-canvas text-xs text-text shadow-[0_0_0_1px_var(--line-strong)] ${className}`}
    >
      <div className={`flex h-10 shrink-0 items-center gap-2 px-3 ${panel ? "border-b border-line" : ""}`}>
        {logo ? (
          <PageLogo logo={logo} colors={own ? colors : null} box={{ width: 96, height: 20 }} className="shrink-0" />
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 font-semibold">
            <LogoMark className="size-4" />
            Showthrough
          </span>
        )}
        {panel && (
          <span className="flex min-w-0 flex-col gap-1 border-l border-line-strong pl-2 text-muted">
            {name}
            {show.date && <Line width="44px" className="-mt-0.5 h-[3px]!" />}
          </span>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className={`flex min-w-0 flex-1 flex-col pb-4 ${panel ? "px-3 pt-3" : "px-7 pt-1"}`}>
          <div className="relative aspect-video overflow-hidden rounded-[6px] bg-stage">
            {poster ? (
              // eslint-disable-next-line @next/next/no-img-element -- the video's own picture
              <img src={poster} alt="" className={`size-full ${shot ? "object-contain" : "object-cover"}`} />
            ) : (
              <span className="grid size-full place-items-center">
                <span className="ml-1 border-y-[7px] border-l-[12px] border-y-transparent border-l-white/90" />
              </span>
            )}
            {!shot && <span className="absolute inset-x-1.5 bottom-1.5 h-[3px] rounded-full bg-white/90" style={chapters ? { maskImage: CUTS, WebkitMaskImage: CUTS } : undefined} />}
          </div>
          {!panel && (
            <div className="mt-2.5 flex items-center gap-2">
              <span className="flex min-w-0 flex-1 flex-col">
                {name}
                {show.date && <Line width="56px" className="mt-1.5" />}
              </span>
              {button}
            </div>
          )}
          {show.reactions && (
            <span className="mt-2.5 flex gap-[7px] self-center rounded-full bg-surface px-2 py-[3px] text-[9px] leading-3 shadow-[inset_0_0_0_1px_var(--line-strong)]">
              <span>👍</span>
              <span>❤️</span>
              <span>🎉</span>
              <span>🔥</span>
            </span>
          )}
          {panel && <span className="mt-2.5 flex gap-[5px] self-center">{buttons}</span>}
          {show.summary && !shot && (
            <span className="mt-3 grid gap-[5px] border-t border-line pt-2.5">
              <Line width="96%" />
              <Line width="90%" />
              <Line width="58%" />
            </span>
          )}
        </div>
        {panel && (
          <div className="flex w-[34%] shrink-0 flex-col gap-2.5 border-l border-line px-2.5 py-3">
            <span className="flex gap-1.5 border-b border-line pb-2">
              {[show.comments, transcript, chapters].map((on, i) => on && <Line key={i} width="100%" className={i === (show.comments ? 0 : transcript ? 1 : 2) ? "bg-text!" : ""} />)}
            </span>
            {show.comments
              ? [88, 94, 76].map((width) => (
                  <span key={width} className="flex gap-1.5">
                    <span className="size-4 shrink-0 rounded-full bg-[color-mix(in_srgb,var(--text)_16%,transparent)]" />
                    <span className="grid flex-1 gap-1 pt-[3px]">
                      <Line width={`${width}%`} />
                      <Line width={`${width - 34}%`} />
                    </span>
                  </span>
                ))
              : (transcript ? [92, 80, 96, 70, 88, 60] : [60, 76, 54, 80, 46]).map((width) => <Line key={width} width={`${width}%`} />)}
          </div>
        )}
      </div>
    </div>
  );
}
