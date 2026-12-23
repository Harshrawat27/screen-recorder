// Reading a public Loom video in the browser, for importing (lib/upload-video.ts). Every request
// goes through the workspace's own Worker (version 9, /api/import), because Loom's files can't be
// read by another website's page.
//
// Loom's addresses are signed and stop working after a while. A long video can outlive its
// address, so when Loom refuses one, a fresh address is asked for once and reading carries on
// where it was. The same signature opens every piece of a streamed (HLS) video.

/** An import problem with a message meant for the person importing. */
export class LoomError extends Error {}

type Signed = { url: string };

/** What went wrong with a Loom request, in words that say what to do. Null: try again by itself. */
function refusal(status: number): string | null {
  if (status === 401 || status === 403 || status === 410)
    return "Loom stopped sharing this video while it was importing. Check it's still public on Loom, then try again.";
  if (status === 404) return "Part of this video is missing on Loom. Play it there to check it works, then try again.";
  if (status >= 500 || status === 429 || status === 408) return null;
  return `Loom refused this video (HTTP ${status}). Try again in a few minutes.`;
}

/**
 * The fetch and retry rules for reading one Loom video with Mediabunny's UrlSource. `first` is its
 * address, `renew` asks our server for a fresh one, `through` turns a Loom address into the
 * Worker's. `problem()` is the first thing that couldn't be recovered from: Mediabunny may report
 * it as something vaguer.
 */
export function loomReader({
  first,
  renew,
  through,
  key,
  signal,
}: {
  first: string;
  renew: () => Promise<Signed>;
  through: (url: string) => string;
  key: string;
  signal: AbortSignal;
}) {
  const root = new URL(first);
  let current = root;
  let version = 0; // goes up with every fresh address
  let renewing: Promise<void> | null = null;
  let problem: LoomError | null = null;
  const fail = (message: string) => (problem ??= new LoomError(message));

  /** Asks for a fresh address, once however many requests need it. */
  function refresh() {
    renewing ??= renew()
      .then((next) => {
        const fresh = new URL(next.url);
        const folder = (u: URL) => u.origin + u.pathname.replace(/[^/]*$/, "");
        // Edited on Loom meanwhile: the rest would be from another version of the video.
        if (folder(fresh) !== folder(root)) throw fail("This video changed on Loom while it was importing. Try again.");
        current = fresh;
        version++;
      })
      .finally(() => (renewing = null));
    return renewing;
  }

  /** The address to ask for now: `url` as Mediabunny knows it, with the signature in use. */
  function signed(url: string) {
    const wanted = new URL(url);
    if (wanted.origin === root.origin && wanted.pathname === root.pathname) return current.href;
    // A piece of a streamed video. Some playlists sign their pieces themselves; that's good until
    // the address was renewed.
    if (!wanted.search || version > 0) wanted.search = current.search;
    return wanted.href;
  }

  const read: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    for (let renewed = false; ; renewed = true) {
      if (renewing) await renewing;
      const used = version;
      const headers = new Headers(init?.headers);
      headers.set("authorization", `Bearer ${key}`);
      const res = await fetch(through(signed(url)), { ...init, headers }); // offline: thrown, retried below
      if (res.ok || res.status === 416) return res;
      void res.body?.cancel().catch(() => {});
      // The Worker's own answers are JSON; Loom's refusals aren't.
      if (res.status === 401 && res.headers.get("content-type")?.includes("json"))
        throw fail("Your Cloudflare refused the import. Reconnect it from the dashboard and try again.");
      const expired = res.status === 401 || res.status === 403 || res.status === 410;
      if (expired && !renewed) {
        if (used === version) await refresh();
        continue;
      }
      const message = refusal(res.status);
      if (message) throw fail(message);
      throw new Error(`Loom isn't answering (HTTP ${res.status})`);
    }
  };

  /** Seconds before trying again after a dropped connection: about two minutes in all, then give up. */
  function retryDelay(attempts: number, error: unknown): number | null {
    if (error instanceof LoomError) {
      problem ??= error;
      return null;
    }
    if (signal.aborted) return null;
    if (attempts <= 7) return Math.min(2 ** (attempts - 1), 30);
    fail("The connection to Loom kept dropping. Check your internet, then try again.");
    return null;
  }

  return { read, retryDelay, problem: () => problem };
}
