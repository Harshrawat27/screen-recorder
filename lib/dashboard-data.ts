import { cache } from "react";
import { listVideos } from "@/lib/cloudflare";
import type { Workspace } from "@/lib/db";
import { listFolders } from "@/lib/folders";
import { memo } from "@/lib/memo";
import { type Usage, getUsage } from "@/lib/usage";

// What the sidebar and the page both show, asked for once per page load.

const videosOnce = cache((url: string, key: string) => listVideos(url, key));
export const libraryOf = (ws: Workspace) => videosOnce(ws.worker_url, ws.upload_key);

const foldersOnce = cache((worker_url: string, upload_key: string, worker_version: number) => listFolders({ worker_url, upload_key, worker_version } as Workspace));
export const foldersOf = async (ws: Workspace | null) => (ws ? foldersOnce(ws.worker_url, ws.upload_key, ws.worker_version) : []);

// The storage line in the sidebar. Kept five minutes, so opening the dashboard doesn't add
// everything up again each time; Settings, Storage always asks for the latest.
const storage = memo(5 * 60_000, async (id: string): Promise<Usage["storage"]> => {
  const [worker_url, upload_key] = id.split("\n");
  const result = await getUsage({ worker_url, upload_key } as Workspace);
  if ("error" in result) throw new Error(result.error); // not kept: asked again next time
  return result.usage.storage;
});
export const storageOf = (ws: Workspace) => (ws.worker_version < 4 ? Promise.resolve(null) : storage(`${ws.worker_url}\n${ws.upload_key}`).catch(() => null));
