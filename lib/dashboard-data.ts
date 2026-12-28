import { cache } from "react";
import { listVideos } from "@/lib/cloudflare";
import type { Workspace } from "@/lib/db";
import { foldersEnabled, listFolders } from "@/lib/folders";
import { memo } from "@/lib/memo";
import { sharingAccount } from "@/lib/organizations";
import { folderLogos } from "@/lib/page-look";
import type { PageLogo } from "@/lib/page-theme";
import { canFind } from "@/lib/team-access";
import { type Usage, getUsage } from "@/lib/usage";
import { isLocked } from "@/lib/watch";
import { getViewer } from "@/lib/watch-access";

// What the sidebar and the page both show, asked for once per page load.

const videosOnce = cache((url: string, key: string) => listVideos(url, key));
export const libraryOf = (ws: Workspace) => videosOnce(ws.worker_url, ws.upload_key);

const foldersOnce = cache((worker_url: string, upload_key: string, worker_version: number) => listFolders({ worker_url, upload_key, worker_version } as Workspace));
/** The folders this person finds: not those only for people who aren't them. */
export const foldersOf = async (ws: Workspace | null) => {
  if (!ws) return [];
  const [folders, viewer] = await Promise.all([foldersOnce(ws.worker_url, ws.upload_key, ws.worker_version), getViewer()]);
  return folders.filter((f) => canFind(f, viewer.id ?? "", ws.admin_id, viewer.email));
};

/** The folders as the sidebar and the top bar show them, each with its logo. */
export type FolderItem = {
  id: string;
  name: string;
  videos: number;
  logo: PageLogo | null;
  /** Not open to everyone with its link. */
  locked: boolean;
  /** People were added to it. For the admin also the first few. */
  shared: boolean;
  people?: string[];
};
export const folderListOf = cache(async (ws: Workspace | null): Promise<FolderItem[]> => {
  if (!ws || !foldersEnabled(ws)) return [];
  const [folders, logos, viewer] = await Promise.all([foldersOf(ws), folderLogos(ws), getViewer()]);
  return folders.map((f) => {
    const list = f.access === "people" ? (f.accessList ?? []) : [];
    return { id: f.id, name: f.name, videos: f.videos, logo: logos.get(f.id) ?? null, locked: isLocked(f), shared: list.length > 0, ...(viewer.id === ws.admin_id && { people: list.slice(0, 2) }) };
  });
});

// The storage line in the sidebar. Kept five minutes, so opening the dashboard doesn't add
// everything up again each time; Settings, Storage always asks for the latest.
const storage = memo(5 * 60_000, async (id: string): Promise<Usage["storage"]> => {
  const [worker_url, upload_key] = id.split("\n");
  const result = await getUsage({ worker_url, upload_key } as Workspace);
  if ("error" in result) throw new Error(result.error); // not kept: asked again next time
  return result.usage.storage;
});
const storageOfOne = (ws: Pick<Workspace, "worker_url" | "upload_key" | "worker_version">) => (ws.worker_version < 4 ? Promise.resolve(null) : storage(`${ws.worker_url}\n${ws.upload_key}`).catch(() => null));

/**
 * What's used of this Cloudflare account's free 10 GB: this organization's storage, plus that of
 * the admin's other organizations in the same account. Nothing when one of them can't say.
 */
export async function storageOf(ws: Workspace): Promise<{ bytes: number; shared: boolean } | null> {
  const others = await sharingAccount(ws.admin_id, ws.owner_id, ws.cf_account_id).catch(() => []);
  const all = await Promise.all([ws, ...others].map(storageOfOne));
  if (all.some((s) => !s)) return null;
  return { bytes: all.reduce((n, s) => n + (s?.bytes ?? 0), 0), shared: others.length > 0 };
}
