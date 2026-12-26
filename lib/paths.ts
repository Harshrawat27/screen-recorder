/** A path to come back to, only ever inside the dashboard. Anything else is the library. */
export function dashboardPath(raw: string | null | undefined): string {
  if (!raw || !/^\/dashboard(?:[/?]|$)/.test(raw)) return "/dashboard";
  const url = new URL(raw, "https://x.invalid");
  if (url.host !== "x.invalid" || !/^\/dashboard(?:\/|$)/.test(url.pathname)) return "/dashboard";
  return url.pathname + url.search;
}
