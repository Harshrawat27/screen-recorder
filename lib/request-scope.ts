// What belongs to one request on Cloudflare.
//
// On Vercel (and in development) a server keeps running, so requests can share a database connection
// and wait for each other's work. On Cloudflare they can't: a connection opened by one request must not
// be used by another, and work started by a request stops when that visitor leaves. So there, anything
// still going on is kept per request, and only finished results are shared (lib/memo.ts, lib/once.ts).

type CloudflareRequest = { env: { HYPERDRIVE?: { connectionString: string } }; ctx: object };

/** The request being answered on Cloudflare; undefined anywhere else. Set by @opennextjs/cloudflare. */
export function cloudflareRequest(): CloudflareRequest | undefined {
  return (globalThis as unknown as Record<symbol, CloudflareRequest | undefined>)[Symbol.for("__cloudflare-context__")];
}

const EVERYONE = {};

/** One value for each request on Cloudflare, and a single one everywhere else. */
export function perRequest<T>(make: () => T): () => T {
  const values = new WeakMap<object, T>();
  return () => {
    const owner = cloudflareRequest()?.ctx ?? EVERYONE;
    let value = values.get(owner);
    if (value === undefined) values.set(owner, (value = make()));
    return value;
  };
}
