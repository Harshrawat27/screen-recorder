// Emails from Showthrough (sign-in codes, email changes, team invites). Sent with Brevo
// (BREVO_API_KEY, showthrough.com authenticated in Brevo with DNS records in Cloudflare), or with
// Resend if RESEND_API_KEY is set instead. EMAIL_FROM can change the sender. To move to another
// provider, only sendEmail below changes.

const FROM = process.env.EMAIL_FROM ?? "Showthrough <hello@showthrough.com>";
// Replies go to a real inbox (hello@ has no mailbox). An email can set its own reply-to instead.
const REPLY_TO = process.env.EMAIL_REPLY_TO ?? "harsh@showthrough.com";

const provider = () => (process.env.BREVO_API_KEY ? "brevo" : process.env.RESEND_API_KEY ? "resend" : null);
export const emailConfigured = () => provider() !== null;

/** "Name <email>" into its parts. */
function sender(from: string) {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { name: m[1] || undefined, email: m[2] } : { email: from.trim() };
}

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

/** Sends one email. Throws when it couldn't be sent (no key, or the provider said no). */
export async function sendEmail(message: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  const which = provider();
  const replyTo = message.replyTo ?? REPLY_TO;
  if (!which) throw new Error("Email isn't set up on this server (BREVO_API_KEY).");
  const res =
    which === "brevo"
      ? await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            sender: sender(FROM),
            to: [{ email: message.to }],
            subject: message.subject,
            htmlContent: message.html,
            textContent: message.text,
            replyTo: { email: replyTo },
          }),
          signal: AbortSignal.timeout(10_000),
        })
      : await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
          body: JSON.stringify({ from: FROM, to: [message.to], subject: message.subject, html: message.html, text: message.text, reply_to: replyTo }),
          signal: AbortSignal.timeout(10_000),
        });
  if (!res.ok) throw new Error(`${which} ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
}
