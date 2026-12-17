// Emails from Showthrough (sign-in codes, email changes, team invites), sent with Resend's API.
// Needs RESEND_API_KEY on the server, and showthrough.com verified as a sending domain in Resend
// (a few DNS records in Cloudflare). EMAIL_FROM can change the sender.

const FROM = process.env.EMAIL_FROM ?? "Showthrough <hello@showthrough.com>";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * A plain, readable email: a heading, a few short paragraphs, an optional big code, and an
 * optional button. Every email has a text version too.
 */
export function layout(parts: { heading: string; lines: string[]; code?: string; button?: { label: string; url: string }; footer?: string }) {
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#3f3f46">${escape(t)}</p>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:32px 28px">
<p style="margin:0 0 22px;font-size:15px;font-weight:700;color:#18181b">Showthrough</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#18181b">${escape(parts.heading)}</h1>
${parts.lines.map(p).join("")}
${parts.code ? `<p style="margin:22px 0;font-size:32px;font-weight:700;letter-spacing:8px;color:#18181b;font-family:ui-monospace,Menlo,Consolas,monospace">${escape(parts.code)}</p>` : ""}
${parts.button ? `<p style="margin:22px 0 8px"><a href="${escape(parts.button.url)}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px">${escape(parts.button.label)}</a></p>` : ""}
</div>
${parts.footer ? `<p style="margin:16px 4px 0;font-size:12px;line-height:1.5;color:#71717a">${escape(parts.footer)}</p>` : ""}
</div></body></html>`;
  const text = [parts.heading, "", ...parts.lines, ...(parts.code ? ["", parts.code] : []), ...(parts.button ? ["", `${parts.button.label}: ${parts.button.url}`] : []), ...(parts.footer ? ["", parts.footer] : [])].join("\n");
  return { html, text };
}

/** Sends one email. Throws when it couldn't be sent (no key, or Resend said no). */
export async function sendEmail(message: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  if (!emailConfigured()) throw new Error("Email isn't set up on this server (RESEND_API_KEY).");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [message.to], subject: message.subject, html: message.html, text: message.text, reply_to: message.replyTo }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
}
