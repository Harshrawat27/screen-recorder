// Opens a few pages at an address and says whether the site works there. Only looks.
const PAGES = [
  ["/", 200, "Showthrough"],
  ["/pricing", 200, "Showthrough"],
  ["/login", 200, "Sign in"],
  ["/blog", 200, "Showthrough"],
  ["/dashboard", 307, ""],
  ["/api/custom-domains/resolve?host=nobody.example.com", 404, '"space":null'],
];

async function visit(address, [path, status, text]) {
  try {
    const res = await fetch(`https://${address}${path}`, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
    const body = await res.text();
    return { path, status: res.status, ours: res.headers.get("server") === "cloudflare" && !res.headers.has("x-vercel-id"), ok: res.status === status && body.includes(text) };
  } catch {
    return { path, status: 0, ours: false, ok: false };
  }
}

/** Tries for up to 5 minutes: a new address takes a moment. True when every page is right, three times over. */
export async function look(address) {
  console.log(`\nLooking at https://${address} (a new address can take a few minutes)…`);
  await new Promise((done) => setTimeout(done, 20_000));
  let seen = [];
  for (const end = Date.now() + 300_000; Date.now() < end; await new Promise((done) => setTimeout(done, 10_000))) {
    seen = (await Promise.all([1, 2, 3].flatMap(() => PAGES.map((page) => visit(address, page))))).slice();
    if (seen.every((page) => page.ok && page.ours)) {
      for (const [path] of PAGES) console.log(`  ok  ${path}`);
      return true;
    }
  }
  for (const page of seen.slice(0, PAGES.length)) console.log(`  ${page.ok ? (page.ours ? "ok " : "still the old site") : `WRONG (${page.status || "no answer"})`}  ${page.path}`);
  return false;
}
