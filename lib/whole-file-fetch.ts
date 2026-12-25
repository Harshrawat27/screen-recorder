// A fetch for Mediabunny's UrlSource that never sends Range requests to media.showthrough.com.
//
// Mediabunny reads files in byte ranges and trusts the Content-Length of each answer. Through
// Cloudflare's cache, a ranged answer can carry the wrong length (a 120-byte playlist came back
// as "118"), so the end of the file was cut off: "video.m3u8" became "video.m3u" and the video
// couldn't be read. Here each file is fetched whole (playlists are tiny and segments are a few
// MB), kept for a moment, and the requested part is answered from memory with exact headers.

type Stored = { status: number; statusText: string; body: ArrayBuffer | null };

/** `priority`: "low" lets everything else the page is loading go first. */
export function wholeFileFetch(keep = 8, priority: RequestPriority = "auto"): typeof fetch {
  const files = new Map<string, Promise<Stored>>();
  const order: string[] = [];

  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method !== "GET") return fetch(input, init);
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const range = /bytes=(\d+)-(\d*)/.exec(headers.get("range") ?? "");
    headers.delete("range");

    let stored = files.get(url);
    if (!stored) {
      stored = fetch(url, { ...init, headers, signal: undefined, priority }).then(async (res) => ({
        status: res.status,
        statusText: res.statusText,
        body: res.ok ? await res.arrayBuffer() : null,
      }));
      files.set(url, stored);
      order.push(url);
      if (order.length > keep) files.delete(order.shift()!);
      stored.then((s) => !s.body && files.delete(url)).catch(() => files.delete(url));
    }
    const file = await stored;
    if (!file.body) return new Response(null, { status: file.status, statusText: file.statusText });
    const total = file.body.byteLength;
    if (!range) return new Response(file.body.slice(0), { status: 200, headers: { "content-length": String(total) } });
    const start = Number(range[1]);
    if (start >= total) return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
    const end = range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
    return new Response(file.body.slice(start, end + 1), {
      status: 206,
      headers: { "content-range": `bytes ${start}-${end}/${total}`, "content-length": String(end - start + 1) },
    });
  };
}
