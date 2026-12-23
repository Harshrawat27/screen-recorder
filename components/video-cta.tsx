"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonClass } from "@/components/ui";
import { VideoVisibility } from "@/components/video-visibility";
import Link from "next/link";
import { type Cta, CTA_LABEL_MAX, CTA_MAX, cleanButtons, ctaHost } from "@/lib/cta";
import { openUpgrade } from "@/components/upgrade";
import { EmailDialog } from "@/components/email-dialog";
import { EmbedDialog } from "@/components/embed-dialog";
import { prepareEmailPreview } from "@/lib/email-preview";

// The call-to-action buttons under a shared video, and the owner's tools for the video (shown
// in the share page's top bar). Each button shows, in small type, the site it opens. The owner
// adds, changes and removes them right on the page.

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text";

const ArrowIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-3.5 shrink-0">
    <path d="M5 11l6-6M6 5h5v5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Row = Cta & { key: number };
let nextKey = 0;
const row = (b: Cta = { label: "", url: "" }): Row => ({ ...b, key: nextKey++ });

/** The owner's "Edit" button on the share page. The editor is paid: on the free plan it offers the upgrade. */
function EditButton({ space, id, locked }: { space: string; id: string; locked: boolean }) {
  const icon = (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-4">
      <circle cx="6" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.2 8.4 19 17M8.2 15.6 19 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
  if (locked)
    return (
      <button type="button" onClick={() => openUpgrade("editor")} className={buttonClass("secondary", "sm")}>
        {icon}
        Edit
      </button>
    );
  return (
    <Link href={`/editor/${space}/${id}`} className={buttonClass("secondary", "sm")}>
      {icon}
      Edit
    </Link>
  );
}

/** The owner's "Download image" button for a screenshot. On the free plan it offers the upgrade. */
function ImageDownloadButton({ image, locked }: { image: string; locked: boolean }) {
  const [busy, setBusy] = useState(false);
  async function download() {
    if (locked) return openUpgrade("screenshotDownload");
    setBusy(true);
    try {
      const res = await fetch(image, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const name = document.title.replace(/\s*\|\s*Showthrough\s*$/, "").replace(/[\\/:*?"<>|]+/g, " ").trim() || "Screenshot";
      const a = Object.assign(document.createElement("a"), { href: url, download: `${name}.png` });
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      window.open(image, "_blank", "noopener");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={download} disabled={busy} className={buttonClass("secondary", "sm")}>
      {busy ? "Downloading…" : "Download image"}
    </button>
  );
}

export type CtaState = { buttons: Cta[]; isOwner: boolean; enabled: boolean; loaded: boolean };

/** The video's buttons and whether the viewer may edit them, loaded once for the page. */
export function useCta(space: string, id: string) {
  const [state, setState] = useState<CtaState>({ buttons: [], isOwner: false, enabled: false, loaded: false });
  const api = `/api/v/${space}/${id}/cta`;
  useEffect(() => {
    let live = true;
    fetch(api)
      .then((res) => res.json())
      .then(
        (data: { buttons?: Cta[]; isOwner?: boolean; enabled?: boolean }) =>
          live && setState({ buttons: data.buttons ?? [], isOwner: Boolean(data.isOwner), enabled: Boolean(data.enabled), loaded: true }),
      )
      .catch(() => live && setState((s) => ({ ...s, loaded: true })));
    return () => {
      live = false;
    };
  }, [api]);
  return { ...state, api, setButtons: (buttons: Cta[]) => setState((s) => ({ ...s, buttons })) };
}
export type CtaHandle = ReturnType<typeof useCta>;

/** The buttons viewers see under the video. Each shows, in small type, the site it opens. */
export function CtaButtons({ cta }: { cta: CtaHandle }) {
  if (!cta.buttons.length) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {cta.buttons.map((b, i) => (
        <a
          key={`${b.url}-${i}`}
          href={b.url}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          title={b.url}
          className={buttonClass(i === 0 ? "primary" : "secondary", "md", "h-auto min-h-11 max-w-full py-1.5")}
        >
          <span className="flex min-w-0 flex-col items-start leading-tight">
            <span className="truncate">{b.label}</span>
            <span className="truncate text-[11.5px] font-normal opacity-60">{ctaHost(b.url)}</span>
          </span>
          <ArrowIcon />
        </a>
      ))}
    </div>
  );
}

/**
 * The owner's tools for this video, shown in the page's top bar: the buttons under it,
 * Edit (or Download image for a screenshot), Embed and (on a team) who can see it.
 */
export function CtaOwnerTools({
  cta,
  space,
  id,
  title,
  image = null,
  downloadLocked = false,
  editLocked = false,
  fresh = false,
}: {
  cta: CtaHandle;
  space: string;
  id: string;
  title?: string | null;
  /** A screenshot: "Download image" instead of "Edit", and no embed. */
  image?: string | null;
  downloadLocked?: boolean;
  editLocked?: boolean;
  /** Just recorded: get the email preview ready in the background. */
  fresh?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [embed, setEmbed] = useState(false);
  const [email, setEmail] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const prepare = fresh && cta.isOwner && !image;
  useEffect(() => (prepare ? prepareEmailPreview(space, id) : undefined), [prepare, space, id]);
  if (!cta.isOwner) return null;
  const { buttons } = cta;

  function edit() {
    setRows(buttons.length ? buttons.map((b) => row(b)) : [row()]);
    setError("");
    setOpen(true);
  }

  const update = (key: number, patch: Partial<Cta>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    // Rows left completely empty are ignored, so an unused "Add another" doesn't block saving.
    const filled = rows.filter((r) => r.label.trim() || r.url.trim()).map(({ label, url }) => ({ label, url }));
    const checked = cleanButtons(filled);
    if (typeof checked === "string") return setError(checked);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(cta.api, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ buttons: filled }) });
      const data = (await res.json().catch(() => ({}))) as { buttons?: Cta[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      cta.setButtons(data.buttons ?? []);
      setOpen(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Buttons under videos are on the paid plan: on free, pressing it offers the upgrade. */}
      <button type="button" onClick={cta.enabled ? edit : () => openUpgrade("cta")} className={buttonClass("secondary", "sm")}>
        {buttons.length ? (
          "Edit buttons"
        ) : (
          <>
            <span aria-hidden className="text-base leading-none">+</span> Add a button
          </>
        )}
      </button>
      {image ? <ImageDownloadButton image={image} locked={downloadLocked} /> : <EditButton space={space} id={id} locked={editLocked} />}
      {!image && (
        <>
          <button type="button" onClick={() => setEmbed(true)} className={buttonClass("secondary", "sm")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-4">
              <path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Embed
          </button>
          <EmbedDialog space={space} id={id} title={title} open={embed} onOpenChange={setEmbed} />
          <button type="button" onClick={() => setEmail(true)} className={buttonClass("secondary", "sm")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden className="size-4">
              <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="m4.5 7.5 7.5 6 7.5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Copy for email
          </button>
          <EmailDialog space={space} id={id} open={email} onOpenChange={setEmail} />
        </>
      )}
      <VideoVisibility space={space} id={id} />

      <Dialog open={open} onOpenChange={(next) => !next && !busy && setOpen(false)}>
        <DialogContent className="max-w-lg">
          <form onSubmit={save}>
            <DialogHeader>
              <DialogTitle>Buttons under your video</DialogTitle>
              <DialogDescription>Book a call, try your product, read the doc. Viewers see each button and the site it opens.</DialogDescription>
            </DialogHeader>

            <div className="mt-5 max-h-[50vh] space-y-3 overflow-y-auto pr-1">
              {rows.map((r, i) => (
                <div key={r.key} className="rounded-card border border-line p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Button {i + 1}</span>
                    <button
                      type="button"
                      onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                      className="text-sm text-muted hover:text-text"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_3fr]">
                    <input
                      autoFocus={i === rows.length - 1}
                      value={r.label}
                      maxLength={CTA_LABEL_MAX}
                      onChange={(e) => update(r.key, { label: e.target.value })}
                      placeholder="Book a call"
                      aria-label={`Button ${i + 1} label`}
                      className={inputClass}
                    />
                    <input
                      value={r.url}
                      onChange={(e) => update(r.key, { url: e.target.value })}
                      placeholder="https://cal.com/you"
                      aria-label={`Button ${i + 1} link`}
                      inputMode="url"
                      autoCapitalize="off"
                      spellCheck={false}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
              {rows.length === 0 && <p className="text-sm text-muted">No buttons. Save to remove them from the video.</p>}
            </div>

            {rows.length < CTA_MAX && (
              <button type="button" onClick={() => setRows((list) => [...list, row()])} className={buttonClass("secondary", "sm", "mt-3")}>
                <span aria-hidden className="text-base leading-none">+</span> Add another button
              </button>
            )}
            {error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose className={buttonClass("ghost", "md")} disabled={busy}>
                Cancel
              </DialogClose>
              <button type="submit" disabled={busy} className={buttonClass("primary", "md")}>
                {busy ? "Saving…" : "Save"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
