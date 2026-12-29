import { Pool } from "pg";
import { cloudflareRequest, perRequest } from "@/lib/request-scope";

// One pool per server (and one across hot reloads in development). On Cloudflare one per request, to
// Hyperdrive, which keeps the real connections open next to the database. A Worker may only have a few
// connections open at once, and the calls to customers' Workers need some too.
const poolOf = perRequest(() => {
  const cloudflare = cloudflareRequest();
  if (cloudflare) {
    const pool = new Pool({ connectionString: cloudflare.env.HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL, max: 3 });
    pool.on("error", () => {}); // a visitor who left takes the connection along; nothing is waiting for it
    return pool;
  }
  const kept = globalThis as unknown as { pgPool?: Pool };
  return (kept.pgPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));
});

/** The database. Used like any pg Pool; which one it is gets decided when it's used. */
export const pool = new Proxy({} as Pool, {
  has: (_, key) => key in Pool.prototype,
  get(_, key) {
    const real = poolOf();
    const value = Reflect.get(real, key, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
