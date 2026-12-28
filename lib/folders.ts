import { type VideoSummary, listVideos } from "@/lib/cloudflare";
import type { Workspace } from "@/lib/db";
import { FOLDER_LOCK_VERSION, type WatchChoice, type WatchRules } from "@/lib/watch";

// Folders live in the user's D1 (Worker version 4+). These helpers call their Worker.

export const FOLDER_ID = /^[a-z0-9]{8,64}$/;
export const FOLDER_NAME_MAX = 80;

/**
 * From version 12 also who can open it (lib/watch.ts), and how many of its videos follow that. The list
 * of people is only for the admin: `publicFolder` leaves it out.
 */
export type Folder = { id: string; name: string; createdAt: number; updatedAt: number; videos: number; following?: number } & WatchRules;
export const publicFolder = ({ id, name, createdAt, updatedAt, videos }: Folder) => ({ id, name, createdAt, updatedAt, videos });

/** Who can open a folder, to save. `password`: a hash, null for none, undefined to keep it. */
export type FolderRules = { access: WatchChoice; list: string[]; password: string | null | undefined };

/** A typed name, tidied, or what's wrong with it. */
export function cleanFolderName(raw: unknown): { name: string } | { error: "empty" | "too_long" } {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  return !name ? { error: "empty" } : name.length > FOLDER_NAME_MAX ? { error: "too_long" } : { name };
}

export const foldersEnabled = (ws: Workspace | null) => Boolean(ws && ws.worker_version >= 4);

async function call<T>(ws: Workspace, path: string, method = "GET", body?: unknown): Promise<{ status: number; data: T | null }> {
  const res = await fetch(`${ws.worker_url}/api/folders${path}`, {
    method,
    headers: { authorization: `Bearer ${ws.upload_key}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
}

/** Every folder, or an empty list when the Worker doesn't have folders yet or can't be reached. */
export async function listFolders(ws: Workspace | null): Promise<Folder[]> {
  if (!ws || !foldersEnabled(ws)) return [];
  try {
    const { data } = await call<{ folders: Folder[] }>(ws, "");
    return data?.folders ?? [];
  } catch {
    return [];
  }
}

/** One folder, null if it's gone. Fails when that can't be known. */
export async function getFolder(ws: Workspace, id: string): Promise<Folder | null> {
  const { status, data } = await call<{ folders: Folder[] }>(ws, "");
  if (status !== 200 || !data) throw new Error(`Could not read the folders (${status})`);
  return data.folders.find((f) => f.id === id) ?? null;
}

/** A folder and the finished videos in it, newest first. Null if it's gone; fails when that can't be known. */
export async function folderWithVideos(ws: Workspace, id: string): Promise<{ folder: Folder; videos: VideoSummary[] } | null> {
  if (!foldersEnabled(ws)) return null;
  if (ws.worker_version >= FOLDER_LOCK_VERSION) {
    const { status, data } = await call<{ folder: Folder; videos: VideoSummary[] }>(ws, `/${id}`);
    if (status === 404 || status === 400) return null;
    if (status !== 200 || !data) throw new Error(`Could not read a folder (${status})`);
    return data;
  }
  const [folder, library] = await Promise.all([getFolder(ws, id), listVideos(ws.worker_url, ws.upload_key)]);
  if (!library.reachable) throw new Error("Could not read a folder's videos");
  return folder && { folder, videos: library.videos.filter((v) => v.folderId === id && v.ready) };
}

export async function createFolder(ws: Workspace, name: string, rules?: FolderRules | null) {
  return call<{ folder: Folder }>(ws, "", "POST", { name, ...rules });
}

/**
 * Changes its name, who can open it, or both. `version`: the one that was looked at; 409 if someone
 * changed it since. `keep`: videos that were open and follow it stay open.
 */
export async function changeFolder(ws: Workspace, id: string, change: { name?: string } & Partial<FolderRules> & { version?: number; keep?: boolean }) {
  return call<{ name: string; folder?: Folder }>(ws, `/${id}`, "PATCH", change);
}

/** Takes one email off its list of people (version 12). Only for whoever that email is. */
export async function leaveFolder(ws: Workspace, id: string, email: string) {
  return call<{ ok: true; left: boolean }>(ws, `/${id}/leave`, "POST", { email });
}

export async function deleteFolder(ws: Workspace, id: string) {
  return call<{ ok: true }>(ws, `/${id}`, "DELETE");
}
