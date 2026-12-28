// Who can watch a video: the choices, the list of people, and what they're called. Plain functions
// (no server code), shared by the popup, the dashboard's pages and the server's checks.
//
//   link     anyone with the link, with or without a password (the default)
//   team     signed in, and in this organization
//   people   signed in with an email on the list, or at a company on it ("@acme.com")
//
// The admin and whoever recorded the video can always watch it. Kept in the owner's own Cloudflare
// (version 10 of their Worker), which refuses a locked video's files without a pass from us
// (lib/watch-access.ts).
//
// A folder has the same choices (version 12). A video that nobody chose anything for follows its
// folder; one with a choice of its own keeps that.

export type WatchChoice = "link" | "team" | "people";

/** Choosing who can watch needs version 10 of the video backend, and who can open a folder version 12. */
export const WATCH_VERSION = 10;
export const FOLDER_LOCK_VERSION = 12;
export const LIST_MAX = 200;
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 200;

/** What a video's settings look like, on a database row or from the Worker. */
export type WatchRules = {
  /** Null until someone saves the popup: then it's "link". */
  access?: WatchChoice | null;
  accessList?: string[];
  hasPassword?: boolean;
  accessVersion?: number;
  /** What was chosen for the video itself (version 12). Null: it follows its folder, if it's in one. */
  ownAccess?: WatchChoice | null;
  /** The folder whose lock it follows. Whoever typed that folder's password can watch it. */
  lockedBy?: { id: string; version: number } | null;
};

export const isLocked = (video: WatchRules) => video.access === "team" || video.access === "people" || Boolean(video.hasPassword);

/** Only a confirmed address counts: Google's, or one that got our code. */
export const confirmedEmail = (user: { email: string; emailVerified?: boolean | null }) => (user.emailVerified ? user.email : null);

/** The short name of the current choice, on buttons and pictures. `mine`: said by whoever recorded it. */
export function watchLabel(video: WatchRules, mine = true) {
  if (video.access === "team") return { icon: "users" as const, tag: "My team", text: "My team" };
  if (video.access === "people") return { icon: "lock" as const, tag: mine ? "People I added" : "Only some people", text: mine ? "People I added" : "Only some people" };
  if (video.hasPassword) return { icon: "key-round" as const, tag: "Password", text: "Anyone with the password" };
  return { icon: "link" as const, tag: null, text: "Anyone with the link" };
}

// Addresses anyone can sign up for: "@gmail.com" would let in the whole world.
const PUBLIC_DOMAINS = new Set(
  `gmail.com googlemail.com icloud.com me.com mac.com aol.com aim.com proton.me protonmail.com pm.me mail.com email.com usa.com zoho.com zohomail.com zohomail.in
   fastmail.com fastmail.fm hey.com duck.com tutanota.com tutanota.de tutamail.com tuta.com tuta.io keemail.me hushmail.com inbox.com inbox.lv mail.ru bk.ru list.ru internet.ru
   yandex.com yandex.ru ya.ru rambler.ru qq.com foxmail.com 163.com 126.com yeah.net sina.com sina.cn sohu.com aliyun.com 139.com 189.cn naver.com daum.net hanmail.net kakao.com
   rediffmail.com sify.com docomo.ne.jp ezweb.ne.jp softbank.ne.jp i.softbank.jp nifty.com web.de t-online.de freenet.de arcor.de posteo.de posteo.net mailbox.org
   orange.fr wanadoo.fr free.fr laposte.net sfr.fr neuf.fr bbox.fr libero.it virgilio.it tiscali.it alice.it tin.it terra.com.br uol.com.br bol.com.br ig.com.br
   seznam.cz centrum.cz post.cz wp.pl o2.pl onet.pl interia.pl op.pl abv.bg ukr.net i.ua telenet.be skynet.be ziggo.nl kpnmail.nl planet.nl bluewin.ch
   btinternet.com sky.com virginmedia.com ntlworld.com talktalk.net blueyonder.co.uk comcast.net verizon.net att.net sbcglobal.net bellsouth.net cox.net charter.net
   earthlink.net juno.com optonline.net rogers.com shaw.ca sympatico.ca telus.net bigpond.com bigpond.net.au optusnet.com.au xtra.co.nz
   mailinator.com guerrillamail.com 10minutemail.com yopmail.com tempmail.com temp-mail.org sharklasers.com trashmail.com maildrop.cc dispostable.com getnada.com
   privaterelay.appleid.com users.noreply.github.com`.split(/\s+/),
);
// The same, with a country's ending: yahoo.co.uk, hotmail.fr, outlook.de, live.nl, gmx.at.
const PUBLIC_FAMILIES = /^(?:yahoo|ymail|rocketmail|hotmail|outlook|live|msn|gmx|yandex|googlemail|windowslive|passport)\.[a-z]{2,3}(?:\.[a-z]{2})?$/;

export const isPublicDomain = (domain: string) => PUBLIC_DOMAINS.has(domain) || PUBLIC_FAMILIES.test(domain);

const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const LOCAL = /^[^\s@,;<>"()[\]\\:]{1,64}$/;

/** What someone typed, as it's kept ("ana@acme.com" or "@acme.com"), or what's wrong with it. */
export function cleanEntry(input: string): { entry: string } | { error: string } {
  const text = input.trim().toLowerCase();
  const at = text.lastIndexOf("@");
  const local = text.slice(0, Math.max(at, 0));
  const domain = text.slice(at + 1);
  if (at < 0 || !DOMAIN.test(domain) || (local && !LOCAL.test(local))) return { error: "Type an email, or a company like @acme.com." };
  if (local) return { entry: text };
  if (isPublicDomain(domain)) return { error: `Anyone can get an @${domain} address. Add people by their full email.` };
  return { entry: `@${domain}` };
}

/** The list with what someone typed added to it: one or several, with spaces or commas between them. */
export function addEntries(list: string[], typed: string): { list: string[] } | { error: string } {
  const next = [...list];
  for (const part of typed.split(/[\s,;]+/).filter(Boolean)) {
    const cleaned = cleanEntry(part);
    if ("error" in cleaned) return cleaned;
    if (!next.includes(cleaned.entry)) next.push(cleaned.entry);
  }
  return next.length > LIST_MAX ? { error: `Add up to ${LIST_MAX} people or companies.` } : { list: next };
}

/** Whether an email is on the list: itself, or everyone at its company (that exact domain). */
export function onList(email: string | null | undefined, list: string[] | undefined) {
  const text = (email ?? "").trim().toLowerCase();
  const at = text.lastIndexOf("@");
  if (at < 1 || !list?.length) return false;
  return list.includes(text) || (list.includes(text.slice(at)) && !isPublicDomain(text.slice(at + 1)));
}
