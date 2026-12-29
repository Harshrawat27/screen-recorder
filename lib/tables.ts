import { createHash } from "node:crypto";
import { once } from "@/lib/once";
import { pool } from "@/lib/pool";

const has = (hash: string) =>
  pool.query("select 1 from site_tables where hash = $1", [hash]).then(
    ({ rowCount }) => Boolean(rowCount),
    (err: { code?: string }) => {
      if (err.code === "42P01") return false; // the first time ever: not even this table is there
      throw err;
    },
  );

/**
 * Our own tables, made on first use so there's no extra migration step (Better Auth manages
 * user/session/account/verification itself). What was made is written down in `site_tables`, so a server
 * that starts only has to look; and two that start together wait for each other instead of getting in each
 * other's way. Changing the SQL makes it run again, so it has to be fine to run twice ("if not exists").
 */
export function tables(sql: string): () => Promise<void> {
  const hash = createHash("sha256").update(sql).digest("hex");
  return once(async () => {
    if (await has(hash)) return;
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(727274)");
      await client.query("create table if not exists site_tables (hash text primary key, made_at timestamptz not null default now())");
      const { rowCount } = await client.query("select 1 from site_tables where hash = $1", [hash]);
      if (!rowCount) {
        await client.query(sql);
        await client.query("insert into site_tables (hash) values ($1)", [hash]);
      }
      await client.query("commit");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });
}
