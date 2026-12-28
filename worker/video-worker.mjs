// Showthrough video backend. Deployed automatically into each user's own Cloudflare
// account when they connect Cloudflare, with their R2 bucket bound as VIDEOS and (from
// version 2) their D1 database bound as DB.
//
//   PUT    /api/upload/videos/<id>/<file>   upload a segment, playlist or meta.json (needs UPLOAD_KEY)
//   DELETE /api/upload/videos/<id>/<file>   delete a file (needs UPLOAD_KEY)
//   GET    /api/videos                      list recordings with view/comment counts (needs UPLOAD_KEY)
//   GET    /api/search?q=…                  search recordings by title (needs UPLOAD_KEY)
//   PATCH  /api/videos/<id>                 rename a recording (needs UPLOAD_KEY)
//   DELETE /api/videos/<id>                 delete a recording and everything about it (needs UPLOAD_KEY)
//   GET    /api/usage                       storage used, requests and storage operations (needs UPLOAD_KEY)
//   GET    /api/personal?user=…&kind=…     someone's Recent or Watch later list (needs UPLOAD_KEY)
//   POST   /api/personal                    add to Recent or Watch later (needs UPLOAD_KEY)
//   DELETE /api/personal                    remove from Watch later (needs UPLOAD_KEY)
//   GET    /api/avatar?user=…               someone's profile photo version and address (needs UPLOAD_KEY)
//   PUT    /api/avatar/<userId>             save a profile photo (WebP, needs UPLOAD_KEY)
//   DELETE /api/avatar/<userId>             remove it (needs UPLOAD_KEY)
//   GET    /profile/<userId>.webp           the photo itself (public, like videos)
//   GET    /api/folders                     folders with their video counts (needs UPLOAD_KEY)
//   POST   /api/folders                     create a folder (needs UPLOAD_KEY)
//   PATCH  /api/folders/<id>                rename a folder (needs UPLOAD_KEY)
//   DELETE /api/folders/<id>                delete a folder; its videos go back to the library (needs UPLOAD_KEY)
//   GET    /api/folders/<id>                one folder, who can open it, and its videos (version 12, needs UPLOAD_KEY)
//   PATCH  /api/folders/<id>                also { access, list, password, keep }: who can open it (version 12, needs UPLOAD_KEY)
//   POST   /api/folders/<id>/{try,right}    its password, as for a video below (version 12, needs UPLOAD_KEY)
//   POST   /api/folders/<id>/leave          { email }: someone takes themselves off its list (version 12, needs UPLOAD_KEY)
//   GET    /api/social/<id>                 comments, reactions and views of a video (needs UPLOAD_KEY)
//   POST   /api/social/<id>/comments        add a comment (needs UPLOAD_KEY)
//   DELETE /api/social/<id>/comments/<cid>  delete a comment (needs UPLOAD_KEY)
//   POST   /api/social/<id>/reactions       add a reaction (needs UPLOAD_KEY)
//   POST   /api/social/<id>/views           count a view (needs UPLOAD_KEY)
//   GET    /videos/<id>/<file>              public: stream a file (what share links play)
//   GET    /videos/<id>/<pass>/<file>       the same for a locked video, with a pass (version 10)
//   GET    /lock/<id>                       public: { locked }, asked by media.showthrough.com (version 10)
//   GET    /api/videos/<id>                 one recording, with who recorded it (needs UPLOAD_KEY)
//   PATCH  /api/videos/<id>                 also { visibility, sharedWith } (needs UPLOAD_KEY)
//   PATCH  /api/videos/<id>                 also { access, list, password }: who can watch (version 10, needs UPLOAD_KEY)
//   GET    /api/access/<id>                 who can watch it (version 10, needs UPLOAD_KEY)
//   POST   /api/access/<id>/try             someone types the password: counts the try (version 10, needs UPLOAD_KEY)
//   POST   /api/access/<id>/right           it was right: forgets their tries (version 10, needs UPLOAD_KEY)
//   POST   /api/access/<id>/copy            an edited video keeps the lock (version 10, needs UPLOAD_KEY)
//   POST   /api/members                     register a team member's upload key (needs UPLOAD_KEY)
//   DELETE /api/members/<userId>            revoke it (needs UPLOAD_KEY)
//   GET    /api/notifications?user=…        someone's latest notifications and unread count (needs UPLOAD_KEY)
//   POST   /api/notifications/read          mark someone's notifications read (needs UPLOAD_KEY)
//   GET    /live?ticket=…                   WebSocket: new notifications as they happen (signed ticket)
//   POST   /api/ai/<id>/part?start=…&live=1 a piece of speech -> its lines (version 11; without live: version 8)
//   POST   /api/ai/<id>/{start,title,lines,summary}   captions, title, summary, chapters (version 11, see handleAi)
//   POST   /api/ai/<id>/finish?…            after Stop, extension 0.19 and older (version 8)
//   GET    /api/import?url=…               a public Loom video, passed through for importing (version 9)
//   GET    /health                          version check
//
// From version 7, team members record with their own key (a member key). A member key can
// only upload and delete the files of recordings that member made, and read their own profile
// photo; it can't list, read or change anyone else's recordings. Every recording remembers who
// made it (videos.recorded_by; empty means the account owner). Who may see what in the
// dashboard is decided by the Showthrough website, which holds the main key.
//
// From version 7 a new comment or reaction also leaves a notification for whoever recorded the
// video (the account owner, or the team member who made it), and so do views: a teammate
// watching it ("Rahul watched", once per person per video), and the first view from outside the
// team (only for videos recorded after the update, so old videos don't suddenly ping). They live in this account's D1
// and are read by the Showthrough website when its dashboard opens: nothing is kept anywhere else.
// While a dashboard is open it also holds a WebSocket to /live, kept by a Durable Object (Inbox,
// one per person) in this same account. New notifications are pushed down it the moment they're
// saved. Idle connections hibernate, so they cost nothing; the dashboard gets a short-lived ticket
// for its connection from the Showthrough website, signed with UPLOAD_KEY, so the key itself
// never reaches a browser.
//
// From version 3 each recording also has a row in D1 (title, date, length, thumbnail), kept
// in step with its meta.json: the row is written when the extension uploads meta.json. The
// library and search read D1; share pages keep reading meta.json. Recordings made before
// version 3 are copied into D1 the first time they're needed.
//
// From version 10 a video can be locked: a password, only the team, or only people on a list. The
// choice, the list and a slow salted hash of the password are kept in D1. Every file of a locked
// video (the video, its pictures, meta.json, captions, ai.json, cta.json) is refused without a
// pass: "p.<version>.<expires>.<signature>", signed with UPLOAD_KEY by the Showthrough website after
// it has checked who is asking. The pass sits in the path, before the file name, so the playlists'
// relative addresses carry it to every segment. Taking someone's access away raises the video's
// version, which ends the passes given out before.
//
// From version 12 a folder can be locked the same way. A video without a choice of its own follows
// its folder: its files are refused exactly like those of a locked video. Taking a video out of a
// locked folder, or deleting the folder, never opens it: it takes the folder's lock along.
//
// The bucket and database stay private; everything goes through this Worker. The social
// endpoints are only called by the Showthrough website, which checks who is signed in and
// passes their name along. Viewers never talk to these endpoints directly.

const VERSION = 12;
const VIDEO_ID = /^[a-z0-9]{8,64}$/;
// A locked video's file, with its pass (see "Who can watch" below).
const PASS_FILE = /^videos\/([a-z0-9]{8,64})\/(p\.\d{1,9}\.\d{10,16}\.[A-Za-z0-9_-]{43})\/([A-Za-z0-9._-]{1,100})$/;
const EMOJIS = ["👍", "❤️", "😂", "🎉", "😮", "🔥"];
const FILE = /^videos\/[a-z0-9]{8,64}\/[A-Za-z0-9._-]{1,100}$/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, PUT, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Cache-Control, Range",
  "Access-Control-Max-Age": "86400",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" },
  });
}

const bearer = (request) => (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");

function authorized(request, env) {
  const given = bearer(request);
  const expected = env.UPLOAD_KEY || "";
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Member keys are looked up by their SHA-256 (only the hash is stored). Results are kept for a
// minute per Worker instance, so a recording's many uploads don't each read the database; a
// revoked key stops working within that minute.
const memberCache = new Map(); // hash -> { userId, at }
const MEMBER_CACHE_MS = 60_000;

/** The team member a key belongs to, or null. */
async function memberFor(request, env) {
  const given = bearer(request);
  if (!env.DB || given.length < 32 || given.length > 200) return null;
  const hash = await sha256(given);
  const hit = memberCache.get(hash);
  if (hit && Date.now() - hit.at < MEMBER_CACHE_MS) return hit.userId;
  await ensureSchema(env);
  const row = await env.DB.prepare("select user_id from members where key_hash = ?").bind(hash).first();
  const userId = row?.user_id ?? null;
  memberCache.set(hash, { userId, at: Date.now() });
  return userId;
}

/** Every recording folder in R2, with its meta.json if it has one. Used once to fill D1. */
async function videosInBucket(env) {
  const ids = [];
  let cursor;
  do {
    const page = await env.VIDEOS.list({ prefix: "videos/", delimiter: "/", cursor, limit: 1000 });
    for (const prefix of page.delimitedPrefixes) ids.push(prefix.slice("videos/".length, -1));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return Promise.all(
    ids.filter((id) => VIDEO_ID.test(id)).map(async (id) => {
      const meta = await env.VIDEOS.get(`videos/${id}/meta.json`);
      try {
        return { id, meta: meta ? await meta.json() : null };
      } catch {
        return { id, meta: null };
      }
    }),
  );
}

// ---- Comments, reactions and views (D1) ----------------------------------------------------

const SCHEMA = [
  `create table if not exists comments (
     id text primary key, video_id text not null, user_id text not null, user_name text not null,
     user_image text, body text not null, at_sec real, created_at integer not null)`,
  `create index if not exists comments_video on comments (video_id, created_at)`,
  `create table if not exists reactions (
     id text primary key, video_id text not null, user_id text not null, emoji text not null,
     at_sec real, created_at integer not null)`,
  `create index if not exists reactions_video on reactions (video_id)`,
  `create table if not exists views (video_id text primary key, count integer not null default 0)`,
  // Version 3: one row per recording. status is 'uploading' until meta.json arrives.
  `create table if not exists videos (
     id text primary key, title text, created_at integer, duration_sec real, thumbnail text,
     status text not null default 'uploading', updated_at integer not null, folder_id text, bytes integer)`,
  `create index if not exists videos_created on videos (created_at desc)`,
  `create table if not exists settings (key text primary key, value text)`,
  `create table if not exists folders (id text primary key, name text not null, created_at integer not null, updated_at integer not null)`,
  // Version 5: each person's Recent and Watch later. Videos can be from any workspace, so they
  // are stored by space and id. Keyed by account, so team members each keep their own lists.
  `create table if not exists personal (
     user_id text not null, kind text not null, space text not null, video_id text not null, at integer not null,
     primary key (user_id, kind, space, video_id))`,
  `create index if not exists personal_recent on personal (user_id, kind, at desc)`,
  // Version 3: this Worker's own count of its requests and storage operations, per UTC day.
  // Version 7: team members' upload keys (hashed) and who recorded each video.
  `create table if not exists members (user_id text primary key, key_hash text not null unique, created_at integer not null)`,
  // Version 7: notifications for whoever recorded a video. ref_id is the comment, so deleting
  // a comment removes its notification too.
  `create table if not exists notifications (
     id text primary key, recipient text not null, kind text not null, video_id text not null, ref_id text,
     actor_id text not null, actor_name text not null, actor_image text, body text, emoji text, at_sec real,
     created_at integer not null, read_at integer)`,
  `create index if not exists notifications_recipient on notifications (recipient, created_at desc)`,
  `create table if not exists usage_daily (
     day text primary key, requests integer not null default 0, class_a integer not null default 0,
     class_b integer not null default 0)`,
  // Version 10: wrong passwords, so guessing is slow. visitor is a hash, never an address.
  `create table if not exists password_tries (id text primary key, video_id text not null, visitor text not null, at integer not null)`,
  `create index if not exists password_tries_video on password_tries (video_id, at)`,
];
// Full-text index over titles (trigram, so any part of a word matches). Kept separate so a
// database without it still works: search then falls back to a plain scan.
const FTS_SCHEMA = `create virtual table if not exists videos_fts using fts5(id unindexed, title, tokenize = 'trigram')`;

let schemaReady = null;
let hasFts = false;
function ensureSchema(env) {
  schemaReady ??= env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)))
    // Databases made by an early build of version 3 have no folder column yet.
    .then(() => env.DB.prepare("alter table videos add column folder_id text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column bytes integer").run().catch(() => {}))
    // Version 7: who recorded it (empty = the account owner) and who can find it in the dashboard.
    .then(() => env.DB.prepare("alter table videos add column recorded_by text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column visibility text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column shared_with text").run().catch(() => {}))
    .then(() => env.DB.prepare("create index if not exists videos_folder on videos (folder_id)").run())
    // Version 8: replies. A reply points at the comment it sits under (always a top-level one).
    .then(() => env.DB.prepare("alter table comments add column parent_id text").run().catch(() => {}))
    .then(() => env.DB.prepare("create index if not exists comments_parent on comments (parent_id)").run())
    // Version 10: who can watch. access is link, team or people; empty until someone chooses.
    .then(() => env.DB.prepare("alter table videos add column access text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column access_list text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column access_password text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table videos add column access_version integer").run().catch(() => {}))
    // Version 12: who can open a folder, and watch the videos in it. Empty until someone chooses.
    .then(() => env.DB.prepare("alter table folders add column access text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table folders add column access_list text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table folders add column access_password text").run().catch(() => {}))
    .then(() => env.DB.prepare("alter table folders add column access_version integer").run().catch(() => {}))
    // Version 7: "first view" notifications are only for videos recorded from now on.
    .then(() => env.DB.prepare("insert or ignore into settings (key, value) values ('notify_since', ?)").bind(String(Date.now())).run())
    .then(() =>
      env.DB.prepare(FTS_SCHEMA)
        .run()
        .then(() => (hasFts = true))
        .catch((err) => console.warn("Full-text index unavailable, search will scan titles", err)),
    )
    .catch((err) => {
      schemaReady = null;
      throw err;
    });
  return schemaReady;
}

const clean = (value, max) => String(value ?? "").trim().slice(0, max);
const seconds = (value) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value * 10) / 10 : null);

function commentRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.user_name,
    image: row.user_image,
    body: row.body,
    atSec: row.at_sec,
    createdAt: row.created_at,
    parentId: row.parent_id ?? null,
  };
}

async function social(env, videoId) {
  await ensureSchema(env);
  const [comments, reactions, views] = await env.DB.batch([
    env.DB.prepare("select * from comments where video_id = ? order by created_at asc limit 1000").bind(videoId),
    env.DB.prepare("select emoji, user_id, at_sec from reactions where video_id = ? order by created_at asc limit 5000").bind(videoId),
    env.DB.prepare("select count from views where video_id = ?").bind(videoId),
  ]);
  return {
    comments: comments.results.map(commentRow),
    reactions: reactions.results.map((r) => ({ emoji: r.emoji, userId: r.user_id, atSec: r.at_sec })),
    views: views.results[0]?.count ?? 0,
  };
}

async function addComment(env, videoId, input) {
  const body = clean(input.body, 2000);
  const user = input.user ?? {};
  if (!body || !user.id) return null;
  await ensureSchema(env);
  // A reply (version 8). Replying to a reply puts it under the same top-level comment, and
  // whoever wrote the comment being answered hears about it.
  let parent = null;
  if (input.parentId) {
    parent = await env.DB.prepare("select id, user_id, parent_id from comments where id = ? and video_id = ?")
      .bind(clean(input.parentId, 64), videoId)
      .first();
    if (!parent) return "no_parent";
  }
  const row = {
    id: crypto.randomUUID(),
    video_id: videoId,
    user_id: clean(user.id, 100),
    user_name: clean(user.name, 100) || "Someone",
    user_image: user.image ? clean(user.image, 500) : null,
    body,
    at_sec: parent ? null : seconds(input.atSec),
    created_at: Date.now(),
    parent_id: parent ? parent.parent_id || parent.id : null,
  };
  await env.DB.prepare(
    "insert into comments (id, video_id, user_id, user_name, user_image, body, at_sec, created_at, parent_id) values (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(row.id, row.video_id, row.user_id, row.user_name, row.user_image, row.body, row.at_sec, row.created_at, row.parent_id)
    .run();
  const note = {
    refId: row.id,
    actor: { id: row.user_id, name: row.user_name, image: row.user_image },
    body: row.body.slice(0, 280),
    atSec: row.at_sec,
  };
  const told = await notify(env, videoId, input.ownerId, { ...note, kind: "comment" }).catch((err) => {
    console.error("Could not save notification", err);
    return null;
  });
  // On a locked video the website says whether that person may still watch it (tellParent), and
  // the reply's words and the title stay on the video's page (hideReply).
  if (parent && parent.user_id !== told && input.tellParent !== false) {
    await notify(env, videoId, input.ownerId, { ...note, kind: "reply", ...(input.hideReply ? { body: null, untitled: true } : {}) }, parent.user_id).catch((err) =>
      console.error("Could not save notification", err),
    );
  }
  return commentRow(row);
}

async function deleteComment(env, videoId, commentId, input) {
  await ensureSchema(env);
  const row = await env.DB.prepare("select user_id from comments where id = ? and video_id = ?").bind(commentId, videoId).first();
  if (!row) return "not_found";
  // The video owner can delete any comment; anyone else only their own.
  if (!input.isOwner && row.user_id !== input.userId) return "forbidden";
  // Deleting a comment takes its replies (and their notifications) with it.
  await env.DB.batch([
    env.DB.prepare("delete from notifications where ref_id in (select id from comments where parent_id = ?)").bind(commentId),
    env.DB.prepare("delete from comments where parent_id = ?").bind(commentId),
    env.DB.prepare("delete from comments where id = ?").bind(commentId),
    env.DB.prepare("delete from notifications where ref_id = ?").bind(commentId),
  ]);
  return "ok";
}

async function addReaction(env, videoId, input) {
  if (!EMOJIS.includes(input.emoji) || !input.user?.id) return false;
  await ensureSchema(env);
  await env.DB.prepare("insert into reactions (id, video_id, user_id, emoji, at_sec, created_at) values (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), videoId, clean(input.user.id, 100), input.emoji, seconds(input.atSec), Date.now())
    .run();
  await notify(env, videoId, input.ownerId, {
    kind: "reaction",
    actor: { id: clean(input.user.id, 100), name: clean(input.user.name, 100) || "Someone", image: input.user.image ? clean(input.user.image, 500) : null },
    emoji: input.emoji,
    atSec: seconds(input.atSec),
  }).catch((err) => console.error("Could not save notification", err));
  return true;
}

// ---- Notifications (version 7) ------------------------------------------------------------

const NOTIFY_KEEP_MS = 90 * 24 * 60 * 60 * 1000; // older ones are cleared away
const REACTION_QUIET_MS = 10 * 60 * 1000; // the same person's same emoji on a video counts once per 10 minutes

/**
 * Leaves a notification for whoever recorded the video: the team member who made it, or the
 * account owner (whose id the website passes as ownerId). Nobody is notified about their own
 * comments and reactions.
 */
async function notify(env, videoId, ownerId, note, to = null) {
  const video = await env.DB.prepare("select recorded_by, title from videos where id = ?").bind(videoId).first();
  // `to`: someone else to tell (version 8: whoever wrote the comment being replied to).
  const recipient = to || video?.recorded_by || (USER_ID.test(String(ownerId || "")) ? ownerId : "");
  if (!recipient || recipient === note.actor.id) return recipient || null;
  const now = Date.now();
  // A teammate's "watched" is sent once per video, and "first view" once ever.
  if (note.kind === "watched" || note.kind === "first_view") {
    const seen = await env.DB.prepare(
      `select id from notifications where recipient = ? and video_id = ? and kind = ? ${note.kind === "watched" ? "and actor_id = ?" : ""} limit 1`,
    )
      .bind(...[recipient, videoId, note.kind, ...(note.kind === "watched" ? [note.actor.id] : [])])
      .first();
    if (seen) return;
  }
  if (note.kind === "reaction") {
    const recent = await env.DB.prepare(
      "select id from notifications where recipient = ? and video_id = ? and actor_id = ? and kind = 'reaction' and emoji = ? and created_at > ? limit 1",
    )
      .bind(recipient, videoId, note.actor.id, note.emoji, now - REACTION_QUIET_MS)
      .first();
    if (recent) return;
  }
  const id = crypto.randomUUID();
  const statements = [
    env.DB.prepare(
      "insert into notifications (id, recipient, kind, video_id, ref_id, actor_id, actor_name, actor_image, body, emoji, at_sec, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      id,
      recipient,
      note.kind,
      videoId,
      note.refId ?? null,
      note.actor.id,
      note.actor.name,
      note.actor.image ?? null,
      note.body ?? null,
      note.emoji ?? null,
      note.atSec ?? null,
      now,
    ),
  ];
  // Now and then, clear out old notifications so the table stays small.
  if (Math.random() < 0.02) statements.push(env.DB.prepare("delete from notifications where created_at < ?").bind(now - NOTIFY_KEEP_MS));
  await env.DB.batch(statements);
  // Anyone with the dashboard open sees it straight away.
  await push(env, recipient, {
    type: "notification",
    item: {
      id,
      kind: note.kind,
      videoId,
      videoTitle: note.untitled ? null : (video?.title ?? null),
      commentId: note.refId ?? null,
      actor: { name: note.actor.name, image: note.actor.image ?? null },
      body: note.body ?? null,
      emoji: note.emoji ?? null,
      atSec: note.atSec ?? null,
      createdAt: now,
      read: false,
    },
  }).catch((err) => console.error("Could not push notification", err));
  return recipient;
}

// ---- Live notifications (version 7) --------------------------------------------------------

const enc = new TextEncoder();

async function hmac(key, text) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Who a /live ticket is for: "<userId>.<expiresAt>.<signature>", made by the website with UPLOAD_KEY. */
async function liveUser(env, ticket) {
  const [user, expires, sig] = String(ticket || "").split(".");
  if (!env.UPLOAD_KEY || !USER_ID.test(user || "") || !/^\d{10,16}$/.test(expires || "") || !sig) return null;
  if (Number(expires) < Date.now()) return null;
  return sameText(sig, await hmac(env.UPLOAD_KEY, `live.${user}.${expires}`)) ? user : null;
}

/** Sends a message to everyone signed in as this person with a dashboard open. */
async function push(env, userId, message) {
  if (!env.INBOX) return;
  const inbox = env.INBOX.get(env.INBOX.idFromName(userId));
  await inbox.fetch("https://inbox/push", { method: "POST", body: JSON.stringify(message) });
}

const MAX_SOCKETS = 20; // per person: tabs and devices

/**
 * One per person: holds their open dashboards' WebSockets. Uses hibernation, so while nothing is
 * happening the connections stay open without running (or costing) anything. It keeps no data.
 */
export class Inbox {
  constructor(state) {
    this.state = state;
    // The dashboard's keep-alive "ping" is answered without waking this object up.
    try {
      if (typeof WebSocketRequestResponsePair === "function") state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    } catch {
      // Older runtimes: webSocketMessage answers instead.
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/push") {
      const text = await request.text();
      for (const ws of this.state.getWebSockets()) {
        try {
          ws.send(text);
        } catch {
          // A connection that's going away; it closes on its own.
        }
      }
      return new Response("ok");
    }
    if ((request.headers.get("upgrade") || "").toLowerCase() === "websocket") {
      const open = this.state.getWebSockets();
      if (open.length >= MAX_SOCKETS) open[0].close(1008, "Too many connections");
      const [client, server] = Object.values(new WebSocketPair());
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response("Not found", { status: 404 });
  }

  webSocketMessage(ws, message) {
    if (message === "ping") ws.send("pong");
  }

  webSocketClose(ws, code) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "Closed");
    } catch {
      // already closed
    }
  }

  webSocketError() {}
}

async function handleLive(request, env, url) {
  if (!env.INBOX) return json({ error: "not_available" }, 501);
  if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket") return json({ error: "websocket_only" }, 426);
  const user = await liveUser(env, url.searchParams.get("ticket"));
  if (!user) return json({ error: "unauthorized" }, 401);
  return env.INBOX.get(env.INBOX.idFromName(user)).fetch(request);
}

async function handleNotifications(request, env, path, url) {
  if (!env.DB) return json({ error: "no_database" }, 501);
  await ensureSchema(env);
  if (path === "/api/notifications" && request.method === "GET") {
    const user = url.searchParams.get("user") || "";
    if (!USER_ID.test(user)) return json({ error: "bad_request" }, 400);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 30, 1), 100);
    const [items, unread] = await env.DB.batch([
      env.DB.prepare(
        `select n.*, v.title, v.recorded_by, ${RULES}
         from notifications n left join videos v on v.id = n.video_id left join folders f on f.id = v.folder_id
         where n.recipient = ? order by n.created_at desc limit ?`,
      ).bind(user, limit),
      env.DB.prepare("select count(*) as n from notifications where recipient = ? and read_at is null").bind(user),
    ]);
    return json({
      unread: unread.results[0]?.n ?? 0,
      items: items.results.map((n) => ({
        id: n.id,
        kind: n.kind,
        videoId: n.video_id,
        videoTitle: n.title ?? null,
        commentId: n.ref_id ?? null,
        actor: { name: n.actor_name, image: n.actor_image },
        body: n.body,
        emoji: n.emoji,
        atSec: n.at_sec,
        createdAt: n.created_at,
        read: n.read_at !== null,
        // For the website, which leaves out what this person may no longer watch.
        video: { recordedBy: n.recorded_by ?? null, ...rulesOut(n) },
      })),
    });
  }
  if (path === "/api/notifications/read" && request.method === "POST") {
    const input = await request.json().catch(() => ({}));
    if (!USER_ID.test(String(input.user || ""))) return json({ error: "bad_request" }, 400);
    await env.DB.prepare("update notifications set read_at = ? where recipient = ? and read_at is null").bind(Date.now(), input.user).run();
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

/**
 * Counts a view (unless input.count is false: the website only wants the notification) and
 * tells whoever recorded the video: which teammate watched (input.viewer, sent by the website
 * only for people on this team), or, for anyone else, that the video got its first view.
 */
async function addView(env, videoId, input = {}) {
  await ensureSchema(env);
  let count = null;
  if (input.count !== false) {
    const row = await env.DB.prepare(
      "insert into views (video_id, count) values (?, 1) on conflict (video_id) do update set count = count + 1 returning count",
    )
      .bind(videoId)
      .first();
    count = row?.count ?? 1;
  }
  const who = input.viewer;
  if (who?.id && USER_ID.test(String(who.id))) {
    await notify(env, videoId, input.ownerId, {
      kind: "watched",
      actor: { id: clean(who.id, 100), name: clean(who.name, 100) || "Someone", image: who.image ? clean(who.image, 500) : null },
    }).catch((err) => console.error("Could not save notification", err));
  } else if (count !== null) {
    const row = await env.DB.prepare(
      "select v.created_at as at, s.value as since from videos v join settings s on s.key = 'notify_since' where v.id = ?",
    )
      .bind(videoId)
      .first();
    if (row && Number(row.at) >= Number(row.since)) {
      await notify(env, videoId, input.ownerId, { kind: "first_view", actor: { id: "anyone", name: "Someone", image: null } }).catch((err) =>
        console.error("Could not save notification", err),
      );
    }
  }
  return count ?? 0;
}

/** View and comment counts for the library, keyed by video id. */
async function counts(env) {
  if (!env.DB) return {};
  await ensureSchema(env);
  const [views, comments, reactions] = await env.DB.batch([
    env.DB.prepare("select video_id, count from views"),
    env.DB.prepare("select video_id, count(*) as n from comments group by video_id"),
    env.DB.prepare("select video_id, count(*) as n from reactions group by video_id"),
  ]);
  const out = {};
  const get = (id) => (out[id] ??= { views: 0, comments: 0, reactions: 0 });
  for (const r of views.results) get(r.video_id).views = r.count;
  for (const r of comments.results) get(r.video_id).comments = r.n;
  for (const r of reactions.results) get(r.video_id).reactions = r.n;
  return out;
}

// ---- Recordings in D1 (version 3) ---------------------------------------------------------

const cleanTitle = (value) => clean(value, 200).replace(/\s+/g, " ");

function videoRow(row) {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    durationSec: row.duration_sec,
    thumbnail: row.thumbnail,
    ready: row.status === "ready",
    folderId: row.folder_id ?? null,
    recordedBy: row.recorded_by ?? null,
    visibility: row.visibility === "chosen" ? "chosen" : "team",
    sharedWith: sharedList(row.shared_with),
    ...rulesOut(row),
  };
}
/** Recordings with what their folder says about who can watch, for videoRow. */
const WITH_RULES = () => `select v.*, ${RULES} from videos v left join folders f on f.id = v.folder_id`;

function sharedList(text) {
  try {
    const list = JSON.parse(text || "[]");
    return Array.isArray(list) ? list.filter((id) => typeof id === "string" && USER_ID.test(id)).slice(0, 200) : [];
  } catch {
    return [];
  }
}

/** Statements that save a recording's details (from its meta.json) and its search entry. */
function saveVideoStatements(env, id, meta) {
  const title = cleanTitle(meta.title) || null;
  const statements = [
    env.DB.prepare(
      `insert into videos (id, title, created_at, duration_sec, thumbnail, status, updated_at) values (?, ?, ?, ?, ?, 'ready', ?)
       on conflict (id) do update set title = excluded.title, created_at = coalesce(excluded.created_at, videos.created_at),
         duration_sec = excluded.duration_sec, thumbnail = excluded.thumbnail, status = 'ready', updated_at = excluded.updated_at`,
    ).bind(
      id,
      title,
      typeof meta.createdAt === "number" ? meta.createdAt : null,
      typeof meta.durationSec === "number" ? meta.durationSec : null,
      typeof meta.thumbnail === "string" ? meta.thumbnail : null,
      Date.now(),
    ),
  ];
  if (hasFts) {
    statements.push(env.DB.prepare("delete from videos_fts where id = ?").bind(id));
    statements.push(env.DB.prepare("insert into videos_fts (id, title) values (?, ?)").bind(id, title ?? ""));
  }
  return statements;
}

let indexed = null;
/** Copies recordings made before version 3 into D1, once per database. */
function ensureIndexed(env) {
  indexed ??= (async () => {
    await ensureSchema(env);
    const done = await env.DB.prepare("select value from settings where key = 'indexed'").first();
    if (done) return;
    const found = await videosInBucket(env);
    const statements = [];
    for (const { id, meta } of found) {
      if (meta) statements.push(...saveVideoStatements(env, id, meta));
      else
        statements.push(
          env.DB.prepare("insert or ignore into videos (id, status, created_at, updated_at) values (?, 'uploading', ?, ?)").bind(id, null, Date.now()),
        );
    }
    statements.push(env.DB.prepare("insert or replace into settings (key, value) values ('indexed', ?)").bind(String(Date.now())));
    for (let i = 0; i < statements.length; i += 90) await env.DB.batch(statements.slice(i, i + 90));
  })().catch((err) => {
    indexed = null;
    throw err;
  });
  return indexed;
}

async function listRecordings(env) {
  if (!env.DB) {
    // No database bound: read the bucket directly, like version 2 did.
    const found = await videosInBucket(env);
    return found
      .map(({ id, meta }) => ({
        id,
        title: meta?.title ?? null,
        createdAt: meta?.createdAt ?? null,
        durationSec: meta?.durationSec ?? null,
        thumbnail: meta?.thumbnail ?? null,
        ready: Boolean(meta),
      }))
      .sort((x, y) => (y.createdAt ?? 0) - (x.createdAt ?? 0));
  }
  await ensureIndexed(env);
  const { results } = await env.DB.prepare(`${WITH_RULES()} order by coalesce(v.created_at, v.updated_at) desc limit 5000`).all();
  return results.map(videoRow);
}

/**
 * Title search. Every word must appear somewhere in the title, in any order. Words of three
 * letters or more use the full-text index; shorter ones are checked directly. Titles that
 * start with the query come first, then the newest.
 */
async function searchRecordings(env, query, limit) {
  await ensureIndexed(env);
  const phrase = clean(query, 200).toLowerCase().replace(/\s+/g, " ");
  if (!phrase) {
    const { results } = await env.DB.prepare(`${WITH_RULES()} where v.status = 'ready' order by v.created_at desc limit ?`).bind(limit).all();
    return results.map(videoRow);
  }
  const words = [...new Set(phrase.split(" "))].slice(0, 8);
  const long = hasFts ? words.filter((w) => w.length >= 3) : [];
  const short = words.filter((w) => !long.includes(w));
  const like = (w) => `%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  let sql = `${WITH_RULES()} where v.status = 'ready'`;
  const args = [];
  if (long.length) {
    sql += " and v.id in (select id from videos_fts where videos_fts match ?)";
    args.push(long.map((w) => `"${w.replace(/"/g, '""')}"`).join(" AND "));
  }
  for (const w of short) {
    sql += " and lower(v.title) like ? escape '\\'";
    args.push(like(w));
  }
  sql += " order by (lower(v.title) like ? escape '\\') desc, v.created_at desc limit ?";
  args.push(`${phrase.replace(/[\\%_]/g, (c) => `\\${c}`)}%`, limit);
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  return results.map(videoRow);
}

async function renameRecording(env, id, title) {
  const object = await env.VIDEOS.get(`videos/${id}/meta.json`);
  if (!object) return false;
  const meta = { ...(await object.json()), title };
  await env.VIDEOS.put(`videos/${id}/meta.json`, JSON.stringify(meta), {
    httpMetadata: { contentType: "application/json", cacheControl: "no-cache" },
  });
  await ensureSchema(env);
  await env.DB.batch(saveVideoStatements(env, id, meta));
  return true;
}

/** Removes a recording's files, its row, and its comments, reactions and views. */
async function deleteRecording(env, id) {
  do {
    let cursor;
    do {
      const page = await env.VIDEOS.list({ prefix: `videos/${id}/`, cursor, limit: 1000 });
      const keys = page.objects.map((o) => o.key);
      if (keys.length) await env.VIDEOS.delete(keys);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    await forgetRecording(env, id);
    // "Replace" in the editor finished just now: that goes too. Without its row it would be public.
  } while (await env.VIDEOS.head(`videos/${id}/meta.json`));
}

async function forgetRecording(env, id) {
  await ensureSchema(env);
  const statements = ["videos", "comments", "reactions", "notifications"].map((table) =>
    env.DB.prepare(`delete from ${table} where ${table === "videos" ? "id" : "video_id"} = ?`).bind(id),
  );
  statements.unshift(keepRules(env, id));
  statements.push(env.DB.prepare("delete from views where video_id = ?").bind(id));
  statements.push(env.DB.prepare("delete from password_tries where video_id = ?").bind(id));
  if (hasFts) statements.push(env.DB.prepare("delete from videos_fts where id = ?").bind(id));
  await env.DB.batch(statements);
  locks.delete(id);
  await env.VIDEOS.delete(lockKey(id)).catch(() => {});
}

/** Keeps D1 in step with what the extension uploads and deletes. */
async function afterUpload(env, key, method, body, recorder = null) {
  if (!env.DB) return;
  const [, id, file] = key.split("/");
  if (recorder && method === "PUT") {
    // A team member's recording: remember who made it, from its very first file.
    await ensureSchema(env);
    await env.DB.prepare(
      "insert into videos (id, status, created_at, updated_at, recorded_by) values (?, 'uploading', ?, ?, ?) on conflict (id) do update set recorded_by = coalesce(videos.recorded_by, excluded.recorded_by)",
    )
      .bind(id, Date.now(), Date.now(), recorder)
      .run();
  }
  if (method === "PUT" && file === "meta.json") {
    await ensureSchema(env);
    await env.DB.batch(saveVideoStatements(env, id, JSON.parse(new TextDecoder().decode(body))));
    await takeLock(env, id);
    // The recording is complete: note its size once, for the Usage page.
    await measureVideo(env, id);
  } else if (method === "PUT" && file === "master.m3u8") {
    // A recording has started: show it as uploading until meta.json arrives.
    await ensureSchema(env);
    await env.DB.prepare("insert or ignore into videos (id, status, created_at, updated_at) values (?, 'uploading', ?, ?)")
      .bind(id, Date.now(), Date.now())
      .run();
    await takeLock(env, id);
  } else if (method === "DELETE" && file === "master.m3u8") {
    // A finished video that's locked keeps its row: without it, what's left would be public.
    if ((await lockOf(env, id, true)).locked && (await env.VIDEOS.head(`videos/${id}/meta.json`))) return;
    // The extension cancelled the recording: its captions and pieces of speech go too.
    await forgetRecording(env, id);
    const list = await env.VIDEOS.list({ prefix: `videos/${id}/`, limit: 1000 });
    const ai = list.objects.map((o) => o.key).filter((k) => /\/(ai[.-]|captions-|transcript-)/.test(k));
    if (ai.length) await env.VIDEOS.delete(ai);
  }
}

async function handleVideo(request, env, id) {
  if (!VIDEO_ID.test(id)) return json({ error: "bad_id" }, 400);
  if (request.method === "GET") {
    await ensureIndexed(env);
    const row = await env.DB.prepare(`${WITH_RULES()} where v.id = ?`).bind(id).first();
    return row ? json({ video: videoRow(row) }) : json({ error: "not_found" }, 404);
  }
  if (request.method === "PATCH") {
    const input = await request.json().catch(() => ({}));
    // Who can find it in the dashboard: the whole team, or only chosen members.
    if ("visibility" in input) {
      await ensureIndexed(env);
      const visibility = input.visibility === "chosen" ? "chosen" : "team";
      const shared = Array.isArray(input.sharedWith) ? input.sharedWith.filter((u) => typeof u === "string" && USER_ID.test(u)).slice(0, 200) : [];
      const changed = await env.DB.prepare("update videos set visibility = ?, shared_with = ? where id = ?")
        .bind(visibility, JSON.stringify(visibility === "chosen" ? shared : []), id)
        .run();
      if (changed.meta && changed.meta.changes === 0) return json({ error: "not_found" }, 404);
      return json({ visibility, sharedWith: visibility === "chosen" ? shared : [] });
    }
    // Who can watch it, and who finds it in the dashboard (version 10).
    if ("access" in input) return saveAccess(env, id, input);
    // Move to a folder (or back to the library with null).
    if ("folderId" in input) {
      const moved = await moveVideo(env, id, input.folderId === null ? null : String(input.folderId), input.keep === true);
      if (input.title === undefined || !moved.ok) return moved;
    }
    const title = cleanTitle(input.title);
    if (!title) return json({ error: "empty" }, 400);
    return (await renameRecording(env, id, title)) ? json({ title }) : json({ error: "not_found" }, 404);
  }
  if (request.method === "DELETE") {
    await deleteRecording(env, id);
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

// ---- Who can watch (version 10) ----------------------------------------------------------
//
//   link     anyone with the link, with or without a password (the default)
//   team     signed in, and in this team
//   people   signed in with an email on the list, or at a company on it ("@acme.com")
//
// The website decides who is asking; this Worker only knows whether a video is locked and
// whether a pass is real.

const ACCESS = new Set(["link", "team", "people"]);
const accessOf = (value) => (ACCESS.has(value) ? value : null);
const LIST_MAX = 200;
const LIST_ENTRY = /^[^\s@,;<>"]{0,64}@[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?\.[a-z0-9-]{2,63}$/;
// What the website stores for a password: scrypt$N$r$p$salt$hash.
const PASSWORD_HASH = /^scrypt\$\d{1,9}\$\d{1,3}\$\d{1,3}\$[A-Za-z0-9_-]{16,100}\$[A-Za-z0-9_-]{32,200}$/;

function accessList(text) {
  try {
    const list = JSON.parse(text || "[]");
    return Array.isArray(list) ? list.filter((entry) => typeof entry === "string").slice(0, LIST_MAX) : [];
  } catch {
    return [];
  }
}

const cleanList = (list) => [...new Set((Array.isArray(list) ? list : []).map((entry) => clean(entry, 320).toLowerCase()).filter((entry) => LIST_ENTRY.test(entry)))].slice(0, LIST_MAX);

// What a video (v) and its folder (f) say about who can watch, and what comes out of the two.
const RULES = `v.access, v.access_list, v.access_password, v.access_version, f.id as f_id, f.access as f_access,
  f.access_list as f_access_list, f.access_password as f_access_password, f.access_version as f_access_version`;
const lockedBy = (t) => `(${t}.access in ('team', 'people') or ${t}.access_password is not null)`;
/** The same as rulesOf, in a query. */
const LOCKED = `(${lockedBy("v")} or (v.access is null and ${lockedBy("f")}))`;

/**
 * Who can watch a video: its own choice, or else its folder's (`follows`). A folder anyone can open
 * says nothing about its videos.
 */
function rulesOf(row) {
  const rules = (access, list, password) => ({ access: accessOf(access), list: accessList(list), password: password ?? null });
  const isLocked = (r) => r.access === "team" || r.access === "people" || Boolean(r.password);
  const own = rules(row?.access, row?.access_list, row?.access_password);
  const folder = rules(row?.f_access, row?.f_access_list, row?.f_access_password);
  const follows = !own.access && !own.password && isLocked(folder);
  const now = follows ? folder : own;
  return { ...now, own: own.access, folder, follows, locked: isLocked(now), version: row?.access_version ?? 0 };
}

/** The same for the website. The hash of a password never goes along. */
function rulesOut(row) {
  const { access, list, password, own, follows, version } = rulesOf(row);
  return {
    access,
    accessList: list,
    hasPassword: Boolean(password),
    accessVersion: version,
    ownAccess: own,
    // The folder it's locked by. Whoever typed that folder's password may watch all of its videos.
    lockedBy: follows ? { id: row.f_id, version: row.f_access_version ?? 0 } : null,
  };
}

/**
 * A video's rules. Read by every share page and for every file, so it doesn't wait for the schema:
 * the columns of a new version come with the first dashboard visit after an update. Until then no
 * folder was ever locked, and before version 10 no video either.
 */
async function rulesRow(env, id) {
  for (const sql of [
    `select v.recorded_by, v.folder_id, ${RULES} from videos v left join folders f on f.id = v.folder_id where v.id = ?`,
    "select recorded_by, folder_id, access, access_list, access_password, access_version from videos where id = ?",
  ]) {
    try {
      return await env.DB.prepare(sql).bind(id).first();
    } catch (err) {
      if (!/no such (column|table)/i.test(String(err?.message ?? err))) throw err;
    }
  }
  return null;
}

// Whether a video is locked is asked for every file, so the answer is kept a few seconds. Together
// with media.showthrough.com's own short memory, a video locked now is closed within a minute.
const locks = new Map(); // id -> { locked, version, at }
const LOCK_CACHE_MS = 10_000;

// For when D1 doesn't answer: one file with every locked video and its version. There before a lock
// is, and made again after every change. Before version 12 each locked video had a note of its own;
// those count until the file is there.
const LOCK_NOTES = "locks/all";
const lockKey = (id) => `locks/${id}`;

/** Writes that file from D1. `soon`: [id, version] of videos about to be locked. */
async function noteLocks(env, soon = []) {
  for (let tries = 0; tries < 5; tries++) {
    const old = await env.VIDEOS.head(LOCK_NOTES);
    const { results } = await env.DB.prepare(`select v.id, coalesce(v.access_version, 0) as version from videos v left join folders f on f.id = v.folder_id where ${LOCKED}`).all();
    const notes = Object.fromEntries([...results.map((r) => [r.id, r.version]), ...soon]);
    // Someone else saved in between: read again, or theirs would be lost.
    if (await env.VIDEOS.put(LOCK_NOTES, JSON.stringify(notes), old ? { onlyIf: { etagMatches: old.etag } } : {})) return;
  }
  throw new Error("Could not note which videos are locked");
}

/** Runs a change of who can watch, with the notes right before and after it. */
async function changeLocks(env, soon, change) {
  if (soon.length) await noteLocks(env, soon);
  const result = await change();
  locks.clear();
  // Left as they were, the notes only say "locked" too often, and only while D1 is down.
  await noteLocks(env).catch((err) => console.error("Could not note which videos are locked", err));
  return result;
}

async function notedLock(env, id) {
  const all = await env.VIDEOS.get(LOCK_NOTES);
  if (all) {
    const version = (await all.json())[id];
    return version === undefined ? { locked: false, version: 0 } : { locked: true, version };
  }
  const note = await env.VIDEOS.head(lockKey(id));
  return note ? { locked: true, version: Number(note.customMetadata?.version) || 0 } : { locked: false, version: 0 };
}

/** { locked, version } for a video. `fresh` skips the remembered answer. */
async function lockOf(env, id, fresh = false) {
  if (!env.DB) return { locked: false, version: 0 };
  const hit = locks.get(id);
  if (!fresh && hit && Date.now() - hit.at < LOCK_CACHE_MS) return hit;
  const at = Date.now();
  // If D1 itself doesn't answer, the notes in the bucket do, so public videos keep playing and
  // locked ones stay closed.
  const { locked, version } = await rulesRow(env, id).then(rulesOf, () => notedLock(env, id));
  if (locks.size > 5000) locks.clear();
  locks.set(id, { locked, version, at });
  return { locked, version };
}

/** The version a pass was made for, or null if it isn't real or has run out. */
async function passVersion(env, id, pass) {
  const [, version, expires, sig] = String(pass || "").split(".");
  if (!env.UPLOAD_KEY || !sig || !(Number(expires) > Date.now())) return null;
  return sameText(sig, await hmac(env.UPLOAD_KEY, `watch.${id}.${version}.${expires}`)) ? Number(version) : null;
}

/** Whether a file may be sent, and whether it belongs to a locked video. */
async function mayWatch(env, id, pass) {
  let lock = await lockOf(env, id);
  if (!lock.locked) return { ok: true, locked: false };
  const version = await passVersion(env, id, pass);
  if (version === null) return { ok: false, locked: true };
  // A real pass from after the last change: what's remembered here is out of date.
  if (version > lock.version) lock = await lockOf(env, id, true);
  return { ok: !lock.locked || version === lock.version, locked: lock.locked };
}

/** Locked files stay out of shared caches, and out of the viewer's own after an hour. */
function privateCache(cacheControl) {
  const maxAge = Number(/max-age=(\d+)/i.exec(cacheControl || "")?.[1] ?? 60);
  return !maxAge || /no-cache|no-store/i.test(cacheControl || "") ? "private, no-cache" : `private, max-age=${Math.min(maxAge, 3600)}`;
}

/**
 * What { access, list?, password? } asks for, on top of `before`, or what's wrong with it. password:
 * a new hash, null for none, left out to keep it. `less`: someone may have lost access, so passes
 * from before must stop working. Only adding people doesn't.
 */
function newRules(input, before) {
  if (!ACCESS.has(input.access)) return { error: "bad_access" };
  if (typeof input.password === "string" && !PASSWORD_HASH.test(input.password)) return { error: "bad_password" };
  const { access } = input;
  const list = access === "people" ? cleanList(input.list) : [];
  const password = access !== "link" ? null : input.password === undefined ? before.password : input.password;
  return { access, list, password, less: loses(before, { access, list, password }), locked: access !== "link" || Boolean(password) };
}
const loses = (before, after) =>
  (after.access ?? "link") !== (before.access ?? "link") || after.password !== before.password || before.list.some((entry) => !after.list.includes(entry));

/** PATCH { access, list?, password? } for a video. access "folder": no choice of its own any more. */
async function saveAccess(env, id, input) {
  await ensureIndexed(env);
  const row = await env.DB.prepare(`${WITH_RULES()} where v.id = ?`).bind(id).first();
  if (!row) return json({ error: "not_found" }, 404);
  const before = rulesOf(row);
  const follow = input.access === "folder" && row.f_id;
  const next = follow ? { ...before.folder, access: null, list: [], password: null, less: loses(before, before.folder), locked: rulesOf({ ...row, access: null, access_password: null }).locked } : newRules(input, before);
  if (next.error) return json({ error: next.error }, 400);
  const version = before.version + (next.less ? 1 : 0);
  const { meta } = await changeLocks(env, next.locked ? [[id, version]] : [], () =>
    // visibility is what older versions of the website read: they hide what only some may find.
    env.DB.prepare("update videos set access = ?, access_list = ?, access_password = ?, access_version = ?, visibility = ?, shared_with = '[]' where id = ? and folder_id is ?")
      .bind(next.access, JSON.stringify(next.list), next.password, version, next.access === "people" ? "chosen" : "team", id, row.folder_id ?? null)
      .run(),
  );
  if (meta?.changes === 0) return json({ error: "changed" }, 409);
  if (!next.locked) await env.VIDEOS.delete(lockKey(id)).catch(() => {});
  const saved = await env.DB.prepare(`${WITH_RULES()} where v.id = ?`).bind(id).first();
  const { access, accessList: list, hasPassword, accessVersion, ownAccess, lockedBy } = rulesOut(saved);
  return json({ access, list, hasPassword, version: accessVersion, ownAccess, lockedBy });
}

/** In an update of videos: the lock of the folder it's in now becomes its own. Its people stay the same, so its version does too. */
const TAKE_FOLDER_LOCK = `(access, access_list, access_password, visibility) =
  (select f.access, f.access_list, f.access_password, case f.access when 'people' then 'chosen' else 'team' end from folders f where f.id = videos.folder_id)`;

/**
 * Moves a video to a folder, or out of one (null). Without a choice of its own it follows the folder
 * it goes to, but moving never opens it: from a locked folder to anywhere that isn't, it takes the
 * lock along. `keep`: it goes into a locked folder and stays as it is.
 */
async function moveVideo(env, id, folderId, keep) {
  await ensureIndexed(env);
  // Moved or locked by someone else in between: look again, or it could end up open.
  for (let tries = 0; tries < 5; tries++) {
    const moved = await tryMove(env, id, folderId, keep);
    if (moved) return moved;
  }
  return json({ error: "changed" }, 409);
}

async function tryMove(env, id, folderId, keep) {
  const [video, folder] = await Promise.all([
    env.DB.prepare(`${WITH_RULES()} where v.id = ?`).bind(id).first(),
    folderId ? env.DB.prepare("select * from folders where id = ?").bind(folderId).first() : null,
  ]);
  if (folderId && !folder) return json({ error: "no_folder" }, 404);
  if (!video) return json({ error: "not_found" }, 404);
  if ((video.folder_id ?? null) === folderId) return json({ folderId });
  const before = rulesOf(video);
  const after = rulesOf({ ...video, f_id: folderId, f_access: folder?.access, f_access_list: folder?.access_list, f_access_password: folder?.access_password });
  const follows = after.follows && !keep;
  let set = "";
  if (follows) set = ", access_version = coalesce(access_version, 0) + 1";
  else if (before.follows) set = `, ${TAKE_FOLDER_LOCK}`;
  else if (after.follows) set = ", access = 'link', access_list = '[]'";
  const same = "exists (select 1 from folders where id = ? and coalesce(access_version, 0) = ?)";
  const change = () =>
    env.DB.batch([
      env.DB.prepare(`update videos set folder_id = ?${set} where id = ? and folder_id is ? and access is ?${video.f_id ? ` and ${same}` : ""}${folder ? ` and ${same}` : ""}`).bind(
        folderId,
        id,
        video.folder_id ?? null,
        video.access ?? null,
        ...(video.f_id ? [video.f_id, video.f_access_version ?? 0] : []),
        ...(folder ? [folder.id, folder.access_version ?? 0] : []),
      ),
      env.DB.prepare("update folders set updated_at = ? where id = ?").bind(Date.now(), folderId ?? ""),
    ]);
  const [moved] = await (follows || before.follows ? changeLocks(env, follows ? [[id, before.version + 1]] : [], change) : change());
  return moved.meta?.changes === 0 ? null : json({ folderId });
}

const TRY_WINDOW_MS = 60 * 60 * 1000;
const VISITOR_WINDOW_MS = 15 * 60 * 1000;
const TRIES_PER_VISITOR = 8; // wrong passwords in 15 minutes
const TRIES_PER_VIDEO = 100; // wrong passwords in an hour, from everyone together

/** A typed password, for a video or a folder. The website checks it. */
async function handlePassword(env, action, input, { id, password, version, folder }) {
  const visitor = clean(input.visitor, 100);
  if (!visitor) return json({ error: "bad_request" }, 400);
  if (action === "right") {
    await env.DB.prepare("delete from password_tries where video_id = ? and visitor = ?").bind(id, visitor).run();
    return json({ ok: true });
  }
  if (!password) return json({ error: "no_password" }, 404);
  // Counted before it's checked, in one statement, so many guesses at once don't get past the limit.
  const now = Date.now();
  const [, counted] = await env.DB.batch([
    env.DB.prepare("delete from password_tries where at < ?").bind(now - TRY_WINDOW_MS),
    env.DB.prepare(
      `insert into password_tries (id, video_id, visitor, at) select ?, ?, ?, ?
       where (select count(*) from password_tries where video_id = ?) < ?
         and (select count(*) from password_tries where video_id = ? and visitor = ? and at > ?) < ?`,
    ).bind(crypto.randomUUID(), id, visitor, now, id, TRIES_PER_VIDEO, id, visitor, now - VISITOR_WINDOW_MS, TRIES_PER_VISITOR),
  ]);
  if (!counted.meta?.changes) return json({ error: "too_many" }, 429);
  // Only the website gets the hash, over its own key. It never goes to a browser.
  return json({ hash: password, version, folder: folder ? id : null });
}

async function handleAccess(request, env, path) {
  if (!env.DB) return json({ error: "no_database" }, 501);
  const [id, action, more] = path.slice("/api/access/".length).split("/");
  if (!VIDEO_ID.test(id || "") || more !== undefined) return json({ error: "bad_id" }, 400);

  if (!action && request.method === "GET") {
    try {
      const row = await rulesRow(env, id);
      const { access, accessList: list, hasPassword, accessVersion, ownAccess, lockedBy } = rulesOut(row);
      return json({ access, list, hasPassword, version: accessVersion, recordedBy: row?.recorded_by ?? null, folderId: row?.folder_id ?? null, ownAccess, lockedBy });
    } catch {
      const lock = await lockOf(env, id, true);
      // Locked, but D1 doesn't answer: nobody can be checked, so nobody gets in for now.
      if (lock.locked) return json({ error: "unavailable" }, 503);
      return json({ access: null, list: [], hasPassword: false, version: 0, recordedBy: null, folderId: null, ownAccess: null, lockedBy: null });
    }
  }
  if (request.method !== "POST") return json({ error: "not_found" }, 404);
  const input = await request.json().catch(() => ({}));
  await ensureSchema(env);

  if (action === "try" || action === "right") {
    const row = await env.DB.prepare(`${WITH_RULES()} where v.id = ?`).bind(id).first();
    const { password, follows, version } = rulesOf(row);
    // A folder's password is one password, however many videos it's tried on.
    return follows
      ? handlePassword(env, action, input, { id: row.f_id, password, version: row.f_access_version ?? 0, folder: true })
      : handlePassword(env, action, input, { id, password, version, folder: false });
  }
  // Someone is saving an edit of it, as a new video or (to = id) in its place. Noted before anything
  // is uploaded, so the result is locked the same way (takeLock).
  if (action === "copy") {
    if (!VIDEO_ID.test(String(input.to || ""))) return json({ error: "bad_request" }, 400);
    await ensureIndexed(env);
    const now = Date.now();
    const [, noted] = await env.DB.batch([
      // Saves that never finished.
      env.DB.prepare(`delete from settings where ${COPY_NOTES} and json_extract(value, '$.at') < ?`).bind(now - COPY_NOTE_MS),
      // Only if it's still there, in one statement: nobody can say how a deleted video was locked.
      env.DB.prepare("insert or replace into settings (key, value) select ?, json_object('from', id, 'at', ?) from videos where id = ?").bind(`copy:${input.to}`, now, id),
    ]);
    return noted.meta?.changes ? json({ ok: true }) : json({ error: "gone" }, 410);
  }
  return json({ error: "not_found" }, 404);
}

// settings "copy:<new id>" -> { from, at, rules? }: an edit being saved, and the video it's made from.
const COPY_NOTES = "key >= 'copy:' and key < 'copy;'";
const COPY_NOTE_MS = 7 * 24 * 60 * 60 * 1000;

// Videos with who can watch them now, by their own choice or their folder's.
const EFFECTIVE = `select v.id, v.access_version,
    case when v.access is null and ${lockedBy("f")} then f.access else v.access end as access,
    case when v.access is null and ${lockedBy("f")} then f.access_list else v.access_list end as access_list,
    case when v.access is null and ${lockedBy("f")} then f.access_password else v.access_password end as access_password
  from videos v left join folders f on f.id = v.folder_id`;

/** Run together with deleting a video: edits of it that are still being saved keep its lock. */
function keepRules(env, id) {
  return env.DB.prepare(
    `update settings set value = json_set(value, '$.rules', json((
       select json_object('access', access, 'access_list', access_list, 'access_password', access_password, 'access_version', access_version) from (${EFFECTIVE} where v.id = ?))))
     where ${COPY_NOTES} and json_extract(value, '$.from') = ? and json_extract(value, '$.rules') is null`,
  ).bind(id, id);
}

/** A video saved from the editor takes over the lock of the one it was made from. */
async function takeLock(env, id) {
  const key = `copy:${id}`;
  // Read in one statement, so it can't be deleted in between.
  const row = await env.DB.prepare(
    `select s.value as note, v.access, v.access_list, v.access_password, v.access_version
     from settings s left join (${EFFECTIVE}) v on v.id = json_extract(s.value, '$.from') where s.key = ?`,
  )
    .bind(key)
    .first();
  if (!row) return;
  const { from, rules } = JSON.parse(row.note);
  // rules: it was deleted in the meantime. A replaced video that wasn't still has its own lock.
  const source = rules ?? (from === id ? null : row);
  if (source && (source.access === "team" || source.access === "people" || source.access_password)) {
    // One higher: passes for the deleted video don't open the one that took its place.
    const version = (source.access_version ?? 0) + 1;
    await changeLocks(env, [[id, version]], () =>
      env.DB.prepare("update videos set access = ?, access_list = ?, access_password = ?, access_version = ?, visibility = ? where id = ? and access is null")
        .bind(source.access, source.access_list, source.access_password, version, source.access === "people" ? "chosen" : "team", id)
        .run(),
    );
  }
  await env.DB.prepare("delete from settings where key = ?").bind(key).run();
  locks.delete(id);
}

// ---- Folders -----------------------------------------------------------------------------
//
// One level of folders. A recording is in at most one folder (videos.folder_id); deleting a
// folder puts its recordings back in the library, it never deletes them.

const FOLDER_ID = /^[a-z0-9]{8,64}$/;
const cleanName = (value) => clean(value, 80).replace(/\s+/g, " ");

/** A folder with who can open it. Its own rules, never what a video says. */
const folderRow = (row) => ({
  id: row.id,
  name: row.name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  videos: row.videos ?? 0,
  // How many have no choice of their own, and follow it.
  following: row.following ?? 0,
  access: accessOf(row.access),
  accessList: accessList(row.access_list),
  hasPassword: Boolean(row.access_password),
  accessVersion: row.access_version ?? 0,
});
const FOLDERS = `select f.*, (select count(*) from videos v where v.folder_id = f.id and v.status = 'ready') as videos,
    (select count(*) from videos v where v.folder_id = f.id and v.access is null) as following from folders f`;

async function listFolders(env) {
  await ensureIndexed(env);
  const { results } = await env.DB.prepare(`${FOLDERS} order by lower(f.name)`).all();
  return results.map(folderRow);
}

async function handleFolders(request, env, path) {
  const [id = "", action, more] = path.slice("/api/folders".length).replace(/^\//, "").split("/");
  const method = request.method;
  await ensureIndexed(env);
  const input = method === "POST" || method === "PATCH" ? await request.json().catch(() => ({})) : {};
  if (!id && method === "GET") return json({ folders: await listFolders(env) });
  if (!id && method === "POST") {
    const name = cleanName(input.name);
    if (!name) return json({ error: "empty" }, 400);
    const rules = "access" in input ? newRules(input, { access: null, list: [], password: null }) : null;
    if (rules?.error) return json({ error: rules.error }, 400);
    const now = Date.now();
    const newId = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    await env.DB.prepare("insert into folders (id, name, created_at, updated_at, access, access_list, access_password, access_version) values (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(newId, name, now, now, rules?.access ?? null, rules ? JSON.stringify(rules.list) : null, rules?.password ?? null, rules ? 1 : null)
      .run();
    return json({ folder: folderRow(await env.DB.prepare(`${FOLDERS} where f.id = ?`).bind(newId).first()) });
  }
  if (!FOLDER_ID.test(id) || more !== undefined) return json({ error: "bad_id" }, 400);
  const row = await env.DB.prepare(`${FOLDERS} where f.id = ?`).bind(id).first();
  if (!row) return json({ error: "not_found" }, 404);
  if (action) {
    if (method === "POST" && (action === "try" || action === "right")) return handlePassword(env, action, input, { id, password: row.access_password, version: row.access_version ?? 0, folder: true });
    if (method === "POST" && action === "leave") return leaveFolder(env, id, input);
    return json({ error: "not_found" }, 404);
  }
  if (method === "GET") {
    const { results } = await env.DB.prepare(`${WITH_RULES()} where v.folder_id = ? and v.status = 'ready' order by coalesce(v.created_at, v.updated_at) desc limit 5000`).bind(id).all();
    return json({ folder: folderRow(row), videos: results.map(videoRow) });
  }
  if (method === "PATCH") {
    const name = "name" in input || !("access" in input) ? cleanName(input.name) : null;
    if (name === "") return json({ error: "empty" }, 400);
    if ("access" in input) {
      const refused = await saveFolderAccess(env, row, input);
      if (refused) return refused;
    }
    if (name) await env.DB.prepare("update folders set name = ?, updated_at = ? where id = ?").bind(name, Date.now(), id).run();
    const saved = folderRow(await env.DB.prepare(`${FOLDERS} where f.id = ?`).bind(id).first());
    return json({ name: saved.name, folder: saved });
  }
  if (method === "DELETE") {
    // Its videos keep its lock, in the same step: nothing opens in between.
    await changeLocks(env, [], () =>
      env.DB.batch([
        env.DB.prepare(`update videos set ${TAKE_FOLDER_LOCK} where folder_id = ? and access is null and exists (select 1 from folders f where f.id = videos.folder_id and ${lockedBy("f")})`).bind(id),
        env.DB.prepare("update videos set folder_id = null where folder_id = ?").bind(id),
        env.DB.prepare("delete from folders where id = ?").bind(id),
        env.DB.prepare("delete from password_tries where video_id = ?").bind(id),
      ]),
    );
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

/**
 * Who can open a folder. `version`: what the person changing it was looking at; someone may have left
 * since. `keep`: it was open, and the videos in it stay open.
 */
async function saveFolderAccess(env, row, input) {
  const version = row.access_version ?? 0;
  if (input.version !== undefined && input.version !== version) return json({ error: "changed" }, 409);
  const before = { access: accessOf(row.access), list: accessList(row.access_list), password: row.access_password ?? null };
  const next = newRules(input, before);
  if (next.error) return json({ error: next.error }, 400);
  const wasOpen = !before.password && (before.access ?? "link") === "link";
  const keep = input.keep === true && wasOpen && next.locked;
  const { results } = next.locked && !keep ? await env.DB.prepare("select id, coalesce(access_version, 0) as version from videos where folder_id = ? and access is null").bind(row.id).all() : { results: [] };
  await changeLocks(
    env,
    results.map((v) => [v.id, v.version + (next.less ? 1 : 0)]),
    () =>
      env.DB.batch([
        ...(keep ? [env.DB.prepare("update videos set access = 'link', access_list = '[]' where folder_id = ? and access is null").bind(row.id)] : []),
        env.DB.prepare("update folders set access = ?, access_list = ?, access_password = ?, access_version = ?, updated_at = ? where id = ?").bind(
          next.access,
          JSON.stringify(next.list),
          next.password,
          version + (next.less ? 1 : 0),
          Date.now(),
          row.id,
        ),
        // Someone may have lost access: passes for the videos that follow it end too.
        ...(next.less ? [env.DB.prepare("update videos set access_version = coalesce(access_version, 0) + 1 where folder_id = ? and access is null").bind(row.id)] : []),
      ]),
  );
  return null;
}

/** Someone takes their own email off the list (the website checks that it's theirs). */
async function leaveFolder(env, id, input) {
  const email = clean(input.email, 320).toLowerCase();
  if (!email || email.startsWith("@")) return json({ error: "bad_request" }, 400);
  const listed = "exists (select 1 from folders f, json_each(f.access_list) e where f.id = ?1 and f.access = 'people' and e.value = ?2)";
  const [, left] = await changeLocks(env, [], () =>
    env.DB.batch([
      env.DB.prepare(`update videos set access_version = coalesce(access_version, 0) + 1 where folder_id = ?1 and access is null and ${listed}`).bind(id, email),
      env.DB.prepare(
        `update folders set access_version = coalesce(access_version, 0) + 1,
           access_list = (select json_group_array(e.value) from json_each(folders.access_list) e where e.value <> ?2)
         where id = ?1 and ${listed}`,
      ).bind(id, email),
    ]),
  );
  return json({ ok: true, left: Boolean(left.meta?.changes) });
}

/** Folders whose name contains every word of the query. */
async function searchFolders(env, query, limit) {
  const words = [...new Set(clean(query, 200).toLowerCase().split(/\s+/).filter(Boolean))].slice(0, 8);
  if (!words.length) return [];
  await ensureIndexed(env);
  const like = (w) => `%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { results } = await env.DB.prepare(
    `${FOLDERS} where ${words.map(() => "lower(f.name) like ? escape '\\'").join(" and ")} order by lower(f.name) limit ?`,
  )
    .bind(...words.map(like), limit)
    .all();
  return results.map(folderRow);
}

// ---- Recent and Watch later ----------------------------------------------------------------

const KINDS = new Set(["recent", "watch_later"]);
const LIMITS = { recent: 25, watch_later: 500 };
const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const USER_ID = /^[A-Za-z0-9_-]{1,100}$/;

async function handlePersonal(request, env, url) {
  await ensureSchema(env);
  if (request.method === "GET") {
    const user = url.searchParams.get("user") || "";
    const kind = url.searchParams.get("kind") || "";
    if (!USER_ID.test(user) || !KINDS.has(kind)) return json({ error: "bad_request" }, 400);
    const { results } = await env.DB.prepare("select space, video_id, at from personal where user_id = ? and kind = ? order by at desc limit ?")
      .bind(user, kind, LIMITS[kind])
      .all();
    return json({ items: results.map((r) => ({ space: r.space, videoId: r.video_id, at: r.at })) });
  }
  const input = await request.json().catch(() => ({}));
  const { userId, kind, space, videoId } = input;
  if (!USER_ID.test(String(userId)) || !KINDS.has(kind) || !SPACE.test(String(space)) || !VIDEO_ID.test(String(videoId))) {
    return json({ error: "bad_request" }, 400);
  }
  if (request.method === "POST") {
    await env.DB.batch([
      env.DB.prepare(
        "insert into personal (user_id, kind, space, video_id, at) values (?, ?, ?, ?, ?) on conflict (user_id, kind, space, video_id) do update set at = excluded.at",
      ).bind(userId, kind, space, videoId, Date.now()),
      // Keep each list to its limit: Recent holds the last 25 videos.
      env.DB.prepare(
        `delete from personal where rowid in (
           select rowid from personal where user_id = ? and kind = ? order by at desc limit -1 offset ?)`,
      ).bind(userId, kind, LIMITS[kind]),
    ]);
    return json({ ok: true });
  }
  if (request.method === "DELETE") {
    await env.DB.prepare("delete from personal where user_id = ? and kind = ? and space = ? and video_id = ?").bind(userId, kind, space, videoId).run();
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

// ---- Profile photos (version 6) ------------------------------------------------------------
//
// A small square WebP per person, used in the camera bubble when someone records with their
// photo instead of their camera. Stored in this bucket like videos; its version (time saved)
// is kept in D1 so links change when the photo does.

const AVATAR_MAX_BYTES = 400 * 1024;
const avatarKey = (userId) => `profile/${userId}.webp`;

async function handleAvatar(request, env, url, path) {
  await ensureSchema(env);
  if (request.method === "GET" && path === "/api/avatar") {
    const user = url.searchParams.get("user") || "";
    if (!USER_ID.test(user)) return json({ error: "bad_request" }, 400);
    const row = await env.DB.prepare("select value from settings where key = ?").bind(`avatar:${user}`).first();
    if (!row) return json({ avatar: null });
    return json({ avatar: { version: Number(row.value), url: `${url.origin}/${avatarKey(user)}?v=${row.value}` } });
  }
  const user = path.slice("/api/avatar/".length);
  if (!USER_ID.test(user)) return json({ error: "bad_request" }, 400);
  if (request.method === "PUT") {
    const body = await request.arrayBuffer();
    const bytes = new Uint8Array(body);
    const isWebp = bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    if (!isWebp) return json({ error: "not_webp" }, 400);
    if (body.byteLength > AVATAR_MAX_BYTES) return json({ error: "too_large" }, 413);
    const version = String(Date.now());
    await env.VIDEOS.put(avatarKey(user), body, {
      httpMetadata: { contentType: "image/webp", cacheControl: "public, max-age=31536000, immutable" },
    });
    await env.DB.prepare("insert or replace into settings (key, value) values (?, ?)").bind(`avatar:${user}`, version).run();
    return json({ avatar: { version: Number(version), url: `${url.origin}/${avatarKey(user)}?v=${version}` } });
  }
  if (request.method === "DELETE") {
    await env.VIDEOS.delete(avatarKey(user));
    await env.DB.prepare("delete from settings where key = ?").bind(`avatar:${user}`).run();
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

// ---- Usage -------------------------------------------------------------------------------
//
// Cloudflare's free plan limits Worker requests per day and storage operations per month. The
// Worker counts its own requests and the storage calls it makes, in memory, and adds them to
// D1 every half minute or so (one small write), so counting costs almost nothing. Counts from
// an instance that shuts down before its next write are lost, so the numbers are close, not
// exact; Cloudflare's dashboard has the exact ones.

const tally = { day: "", requests: 0, classA: 0, classB: 0, lastWrite: Date.now() };
const today = () => new Date().toISOString().slice(0, 10);

function count(field, n = 1) {
  const day = today();
  if (tally.day !== day) {
    // A new day: whatever is still pending belongs to the previous one.
    if (tally.day && (tally.requests || tally.classA || tally.classB)) tally.carry = { ...tally };
    Object.assign(tally, { day, requests: 0, classA: 0, classB: 0 });
  }
  tally[field] += n;
}

/** The bucket, with every call counted the way R2 bills it (deletes are free). */
function countedBucket(bucket) {
  const classA = new Set(["put", "list", "createMultipartUpload", "resumeMultipartUpload"]);
  const classB = new Set(["get", "head"]);
  return new Proxy(bucket, {
    get(target, prop) {
      const value = target[prop];
      if (typeof value !== "function") return value;
      return (...args) => {
        if (classA.has(prop)) count("classA");
        else if (classB.has(prop)) count("classB");
        return value.apply(target, args);
      };
    },
  });
}

async function writeTally(env) {
  if (!env.DB) return;
  const batches = [];
  if (tally.carry) {
    batches.push(tally.carry);
    delete tally.carry;
  }
  if (tally.requests || tally.classA || tally.classB) batches.push({ ...tally });
  Object.assign(tally, { requests: 0, classA: 0, classB: 0, lastWrite: Date.now() });
  if (!batches.length) return;
  await ensureSchema(env);
  await env.DB.batch(
    batches.map((t) =>
      env.DB.prepare(
        `insert into usage_daily (day, requests, class_a, class_b) values (?, ?, ?, ?)
         on conflict (day) do update set requests = requests + excluded.requests,
           class_a = class_a + excluded.class_a, class_b = class_b + excluded.class_b`,
      ).bind(t.day, t.requests, t.classA, t.classB),
    ),
  );
}

/**
 * Adds up one recording's files and saves the total. Done once per recording, when it
 * finishes, so the Usage page only has to add up numbers. (Listing the whole bucket in one
 * request would run past the free plan's CPU limit once there are a few thousand files.)
 */
async function measureVideo(env, id) {
  let bytes = 0;
  let cursor;
  do {
    const page = await env.VIDEOS.list({ prefix: `videos/${id}/`, cursor, limit: 1000 });
    for (const object of page.objects) bytes += object.size;
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  await env.DB.prepare("update videos set bytes = ? where id = ?").bind(bytes, id).run();
  return bytes;
}

// Recordings made before sizes were saved are measured a few at a time, on each Usage visit.
const MEASURE_PER_VISIT = 4;

async function usage(env) {
  await ensureIndexed(env);
  await writeTally(env); // include this instance's latest counts
  const unmeasured = await env.DB.prepare("select id from videos where status = 'ready' and bytes is null limit ?").bind(MEASURE_PER_VISIT).all();
  for (const row of unmeasured.results) await measureVideo(env, row.id);

  const day = today();
  const month = day.slice(0, 7);
  const [totals, largest, rows, size, first] = await Promise.all([
    env.DB.prepare(
      `select coalesce(sum(bytes), 0) as bytes, count(*) as recordings, sum(case when bytes is null then 1 else 0 end) as pending
       from videos where status = 'ready'`,
    ).first(),
    env.DB.prepare("select id, title, created_at, bytes from videos where bytes is not null order by bytes desc limit 8").all(),
    env.DB.prepare("select day, requests, class_a, class_b from usage_daily where day >= ? order by day").bind(`${month}-01`).all(),
    env.DB.prepare("select count(*) as n from videos").run(),
    env.DB.prepare("select min(day) as day from usage_daily").first(),
  ]);
  const days = rows.results;
  const sum = (field) => days.reduce((total, row) => total + row[field], 0);
  const todayRow = days.find((row) => row.day === day);
  return {
    storage: {
      bytes: totals.bytes,
      recordings: totals.recordings,
      // Older recordings not measured yet; each visit measures a few more.
      pending: totals.pending ?? 0,
      measuredAt: Date.now(),
      largest: largest.results.map((r) => ({ id: r.id, title: r.title, createdAt: r.created_at, bytes: r.bytes })),
    },
    today: { day, requests: todayRow?.requests ?? 0, classA: todayRow?.class_a ?? 0, classB: todayRow?.class_b ?? 0 },
    month: { month, requests: sum("requests"), classA: sum("class_a"), classB: sum("class_b"), days },
    database: { bytes: size.meta?.size_after ?? null },
    countingSince: first?.day ?? day,
  };
}

async function handleSocial(request, env, path) {
  if (!env.DB) return json({ error: "no_database" }, 501);
  const parts = path.slice("/api/social/".length).split("/");
  const videoId = parts[0];
  if (!VIDEO_ID.test(videoId)) return json({ error: "bad_id" }, 400);
  const method = request.method;
  const input = method === "POST" || method === "DELETE" ? await request.json().catch(() => ({})) : {};

  if (parts.length === 1 && method === "GET") return json(await social(env, videoId));
  if (parts[1] === "comments" && parts.length === 2 && method === "POST") {
    const comment = await addComment(env, videoId, input);
    if (comment === "no_parent") return json({ error: "no_parent" }, 404);
    return comment ? json({ comment }) : json({ error: "empty" }, 400);
  }
  if (parts[1] === "comments" && parts.length === 3 && method === "DELETE") {
    const result = await deleteComment(env, videoId, parts[2], input);
    return result === "ok" ? json({ ok: true }) : json({ error: result }, result === "forbidden" ? 403 : 404);
  }
  if (parts[1] === "reactions" && parts.length === 2 && method === "POST") {
    return (await addReaction(env, videoId, input)) ? json({ ok: true }) : json({ error: "bad_reaction" }, 400);
  }
  if (parts[1] === "views" && parts.length === 2 && method === "POST") {
    return json({ views: await addView(env, videoId, input) });
  }
  return json({ error: "not_found" }, 404);
}

// ---- Team members (version 7) -------------------------------------------------------------

async function handleMembers(request, env, path) {
  if (!env.DB) return json({ error: "no_database" }, 501);
  await ensureSchema(env);
  const userId = path.slice("/api/members".length).replace(/^\//, "");
  if (!userId && request.method === "POST") {
    const input = await request.json().catch(() => ({}));
    const hash = String(input.keyHash || "");
    if (!USER_ID.test(String(input.userId || "")) || !/^[a-f0-9]{64}$/.test(hash)) return json({ error: "bad_request" }, 400);
    // One key per member: a new key replaces the old one.
    await env.DB.prepare(
      "insert into members (user_id, key_hash, created_at) values (?, ?, ?) on conflict (user_id) do update set key_hash = excluded.key_hash, created_at = excluded.created_at",
    )
      .bind(input.userId, hash, Date.now())
      .run();
    memberCache.clear();
    return json({ ok: true });
  }
  if (userId && USER_ID.test(userId) && request.method === "DELETE") {
    await env.DB.prepare("delete from members where user_id = ?").bind(userId).run();
    memberCache.clear();
    return json({ ok: true });
  }
  return json({ error: "not_found" }, 404);
}

/** What a member key may do: upload and delete its own recordings' files, read its own photo. */
// Importing from Loom (version 9). The browser converts a public Loom video into a Showthrough
// video and uploads it here, like an uploaded file. Loom's video files can't be read by another
// website's page, so this Worker fetches them and passes them through, with byte ranges, to the
// signed-in dashboard (it needs this Worker's key). Only Loom's own video addresses are
// fetched. Nothing is stored here: the browser uploads the converted video afterwards.
const IMPORT_HOST = /(^|\.)loom\.com$/;

async function importFetch(request, url) {
  let target;
  try {
    target = new URL(url.searchParams.get("url") || "");
  } catch {
    return json({ error: "bad_url" }, 400);
  }
  if (target.protocol !== "https:" || !IMPORT_HOST.test(target.hostname)) return json({ error: "not_allowed" }, 400);
  const range = request.headers.get("range");
  const upstream = await fetch(target.toString(), { method: request.method, headers: range ? { range } : {} });
  const headers = new Headers(CORS);
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag");
  headers.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers });
}

async function memberRoute(request, env, path, url, userId, ctx) {
  const method = request.method;
  if (path === "/api/import" && (method === "GET" || method === "HEAD")) return importFetch(request, url);
  // Captions and titles for their own recordings (version 8).
  if (path.startsWith("/api/ai/")) {
    const id = path.split("/")[3] ?? "";
    await ensureSchema(env);
    const row = VIDEO_ID.test(id) ? await env.DB.prepare("select recorded_by from videos where id = ?").bind(id).first() : null;
    if (row && row.recorded_by !== userId) return json({ error: "forbidden" }, 403);
    return handleAi(request, env, path, url, ctx);
  }
  if (path === "/api/avatar" && method === "GET") {
    if (url.searchParams.get("user") !== userId) return json({ error: "forbidden" }, 403);
    return handleAvatar(request, env, url, path);
  }
  if (path.startsWith("/api/upload/") && (method === "PUT" || method === "DELETE")) {
    const key = path.slice("/api/upload/".length);
    if (!FILE.test(key)) return json({ error: "bad_key" }, 400);
    const id = key.split("/")[1];
    await ensureSchema(env);
    const row = await env.DB.prepare("select recorded_by from videos where id = ?").bind(id).first();
    // Someone else's recording (or the owner's, which has no recorder): not theirs to change.
    if (row && row.recorded_by !== userId) return json({ error: "forbidden" }, 403);
    if (method === "PUT") {
      const body = await request.arrayBuffer();
      await env.VIDEOS.put(key, body, {
        httpMetadata: {
          contentType: request.headers.get("content-type") || "application/octet-stream",
          cacheControl: request.headers.get("cache-control") || undefined,
        },
      });
      await afterUpload(env, key, method, body, userId).catch((err) => console.error("Could not update D1", err));
      return json({ ok: true, size: body.byteLength });
    }
    await env.VIDEOS.delete(key);
    await afterUpload(env, key, method).catch((err) => console.error("Could not update D1", err));
    return json({ ok: true });
  }
  return json({ error: "forbidden" }, 403);
}

// ---- Captions, titles and summaries (version 8; fast since version 11, Workers AI) ---------
//
// While someone records, the extension sends the voice in short pieces (16 kHz WAV, 6 to 15
// seconds). Each is written out with Whisper straight away and the lines go back to the extension,
// which keeps them. So when they press Stop only the last few words are missing, however long the
// video is. The extension sends what it has at once (the share page shows it), and everything a
// moment later. Then the summary and chapters are written here.
//
//   ai.json             { status, stage, title, summary, chapters, captions, transcript, … }
//   captions-<tag>.vtt  captions for the player
//   transcript-<tag>.json
//
//   status  working | done | failed | quota (Cloudflare's free amount for today is used up)
//   stage   while working: "captions" (the last words are on their way), then "summary"
//
// The website does the same for videos that weren't written while recording (uploads, edited
// videos, the Mac app): it reads the sound in the browser and sends the pieces here.
//
// It all runs on this account's Workers AI, so it uses the account's own free daily amount.
// Whether it runs at all depends on the account owner's Showthrough plan: the website is asked
// (signed with UPLOAD_KEY), and its answer is remembered for ten minutes.

const SITE_URL = "https://www.showthrough.com";
const SPEECH_MODEL = "@cf/openai/whisper-large-v3-turbo";
// The first one writes better, the second is there for when the first is slow, busy or retired.
const TEXT_MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-3.1-8b-instruct-fp8-fast"];
const TITLE_AFTER_WORDS = 40;
const MAX_PIECE_BYTES = 4 * 1024 * 1024;
const MAX_LINES = 20_000;
const AI_CHECK_MS = 10 * 60 * 1000;
let aiCheck = { allowed: null, at: 0 };

const pad4 = (n) => String(n).padStart(4, "0");
const aiKey = (id, file) => `videos/${id}/${file}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Whether the account owner's plan includes AI. Asked from the website, answer kept 10 minutes. */
async function aiAllowed(env, requestUrl) {
  if (env.AI_ALWAYS) return true; // local tests
  if (aiCheck.allowed !== null && Date.now() - aiCheck.at < AI_CHECK_MS) return aiCheck.allowed;
  // showthrough.harsh.workers.dev is "harsh"; showthrough-halden.harsh.workers.dev is "harsh--halden".
  const host = /^showthrough(?:-([a-z0-9-]+))?\.([a-z0-9-]+)\.workers\.dev$/.exec(new URL(requestUrl).hostname);
  if (!host) return false;
  const space = host[1] ? `${host[2]}--${host[1]}` : host[2];
  const ts = String(Date.now());
  try {
    const sig = await hmac(env.UPLOAD_KEY, `ai.${space}.${ts}`);
    const res = await fetch(`${env.SITE_URL || SITE_URL}/api/worker/ai?space=${space}&ts=${ts}&sig=${sig}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
    // Anything else is an answer: a refused question (another key, no such account) is a no.
    const { allowed } = res.ok ? await res.json() : { allowed: false };
    aiCheck = { allowed: Boolean(allowed), at: Date.now() };
    return aiCheck.allowed;
  } catch (err) {
    // The website is unreachable: don't hold the recording's captions hostage to that.
    console.warn("Could not check the plan for AI", err);
    return aiCheck.allowed ?? true;
  }
}

async function readJson(env, key) {
  const object = await env.VIDEOS.get(key);
  if (!object) return null;
  try {
    return await object.json();
  } catch {
    return null;
  }
}

const putJson = (env, key, value, cacheControl = "no-cache") =>
  env.VIDEOS.put(key, JSON.stringify(value), { httpMetadata: { contentType: "application/json", cacheControl } });

/**
 * One video's ai.json while it's being written. R2 takes one write a second for the same file, so
 * changes that come quicker are saved together.
 */
function aiFile(env, id, first) {
  const doc = { version: 1, startedAt: Date.now(), ...first };
  let saving = null;
  let last = 0;
  const write = async () => {
    await wait(Math.max(0, last + 1100 - Date.now()));
    saving = null; // changes from here on need another write
    for (let attempt = 1; ; attempt++) {
      try {
        doc.updatedAt = Date.now();
        await putJson(env, aiKey(id, "ai.json"), doc);
        last = Date.now();
        return;
      } catch (err) {
        if (attempt >= 4) throw err;
        await wait(600 * attempt);
      }
    }
  };
  let chain = Promise.resolve();
  return {
    doc,
    save(change) {
      Object.assign(doc, change);
      saving ??= chain = chain.then(write, write);
      return saving;
    },
  };
}

/** Cloudflare's free daily amount is used up. Not the same as being busy for a moment (3040). */
const outOfAi = (err) => /4006|3036|daily free allocation|10,000 neurons/i.test(String(err?.message ?? err));

/**
 * Asks once, and once more if there's no answer after `hedgeMs` (or it failed): the first good
 * answer counts. Workers AI is usually quick, but now and then one request hangs.
 */
function firstOf(tries, hedgeMs, budgetMs) {
  return new Promise((resolve, reject) => {
    let next = 0;
    let running = 0;
    let lastError = new Error("No answer in time");
    let timer;
    const end = setTimeout(() => finish(reject, lastError), budgetMs);
    const finish = (how, value) => {
      clearTimeout(timer);
      clearTimeout(end);
      next = tries.length;
      how(value);
    };
    const start = () => {
      clearTimeout(timer);
      if (next >= tries.length) return;
      const run = tries[next++];
      running++;
      if (next < tries.length) timer = setTimeout(start, hedgeMs);
      run().then(
        (value) => finish(resolve, value),
        (err) => {
          running--;
          lastError = err;
          if (outOfAi(err)) return finish(reject, err);
          if (next < tries.length) start();
          else if (!running) finish(reject, err);
        },
      );
    };
    start();
  });
}

function base64(bytes) {
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

const round2 = (n) => Math.round(n * 100) / 100;

/** A long line becomes a few, cut after a sentence, with the words' own times. */
function shortLines(segment) {
  const list = Array.isArray(segment.words) ? segment.words : [];
  if (segment.text.length <= 160 || list.length < 8) return [segment];
  const out = [];
  let from = 0;
  let text = "";
  list.forEach((w, i) => {
    text += w.word ?? "";
    const ends = /[.?!。？！]["”»)]?$/.test(text.trim());
    if ((ends && text.length > 50) || text.length > 170 || i === list.length - 1) {
      out.push({ start: list[from].start ?? segment.start, end: w.end ?? segment.end, text: text.trim() });
      from = i + 1;
      text = "";
    }
  });
  return out;
}

/** One piece of speech, written out. Times are moved to where the piece starts in the video. */
async function transcribe(env, bytes, start, language, fast = false) {
  const input = {
    audio: base64(new Uint8Array(bytes)),
    vad_filter: true,
    condition_on_previous_text: false,
    ...(language ? { language } : {}),
    // The last words after Stop: someone is waiting for them.
    ...(fast ? { beam_size: 1 } : {}),
  };
  const run = () => env.AI.run(SPEECH_MODEL, input);
  const result = await firstOf([run, run, run], fast ? 3500 : 7000, 25_000);
  const segments = (result.segments ?? [])
    .filter((s) => !(s.no_speech_prob > 0.8))
    .map((s) => ({ start: s.start ?? 0, end: s.end ?? 0, text: String(s.text ?? "").trim(), words: s.words }))
    .filter((s) => s.text)
    .flatMap(shortLines)
    .map((s) => ({ start: round2(start + s.start), end: round2(start + s.end), text: s.text }));
  return {
    text: segments.map((s) => s.text).join(" ") || String(result.text ?? "").trim(),
    segments,
    language: result.transcription_info?.language ?? language ?? null,
    sure: result.transcription_info?.language_probability ?? null,
  };
}

const words = (text) => (text.match(/\S+/g) ?? []).length;
// Japanese, Chinese and Thai aren't written with spaces: count about two characters as a word.
const said = (text) => Math.max(words(text), Math.round((text.match(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/g) ?? []).length / 2));

/** Asks a text model for JSON. The second model starts when the first is slow. */
async function askJson(env, system, user, maxTokens, { hedgeMs = 4000, budgetMs = 20_000, good = () => true } = {}) {
  const ask = (model) => async () => {
    const result = await env.AI.run(model, {
      messages: [
        { role: "system", content: system },
        // The second model reads less: plenty for a title or a summary.
        { role: "user", content: model === TEXT_MODELS[0] ? user : evenly(user, 24_000) },
      ],
      max_tokens: maxTokens,
      temperature: 0.3,
      // Gemma can think out loud before it answers. Not for this: it takes most of a minute.
      ...(model.includes("gemma-4") ? { chat_template_kwargs: { enable_thinking: false } } : {}),
    });
    const text = typeof result?.response === "string" ? result.response : result?.response ? JSON.stringify(result.response) : (result?.choices?.[0]?.message?.content ?? "");
    const found = /\{[\s\S]*\}/.exec(text);
    const answer = found ? JSON.parse(found[0]) : null;
    if (!answer || !good(answer)) throw new Error(`No usable answer from ${model}`);
    return answer;
  };
  return firstOf(TEXT_MODELS.map(ask), hedgeMs, budgetMs);
}

/** Shorter text, made of whole lines from all over it. */
function evenly(text, max) {
  if (text.length <= max) return text;
  const lines = text.split("\n");
  const every = lines.length / Math.max(1, Math.floor((lines.length * max) / text.length));
  const out = [];
  for (let i = 0; i < lines.length; i += every) out.push(lines[Math.floor(i)]);
  return out.join("\n").slice(0, max);
}

const tidyTitle = (value) =>
  clean(value, 120)
    .replace(/^["'“”‘’]+|["'“”‘’.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

async function writeTitle(env, transcript) {
  const answer = await askJson(
    env,
    'You name screen recordings. Reply with JSON only: {"title": "..."}. The title is 3 to 8 words, says what the video is about, in the same language as the transcript, no quotes, no emoji, no ending period.',
    `Transcript of a screen recording:\n\n${transcript.slice(0, 6000)}`,
    60,
    { hedgeMs: 2500, budgetMs: 12_000, good: (a) => Boolean(tidyTitle(a.title)) },
  );
  return tidyTitle(answer.title);
}

const stamp = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function vttTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
}

/** Captions: long lines are split so each caption fits on two short lines. */
function toVtt(segments) {
  const cues = [];
  const plain = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  for (const seg of segments) {
    // Without spaces between words (Japanese, Chinese), it's split by characters.
    const spaced = /\s/.test(seg.text);
    const list = spaced ? seg.text.split(/\s+/) : [...seg.text];
    const pieces = Math.max(1, Math.ceil(seg.text.length / (spaced ? 84 : 40)));
    const per = Math.ceil(list.length / pieces);
    const length = (seg.end - seg.start) / pieces;
    for (let i = 0; i < pieces; i++) {
      const text = list.slice(i * per, (i + 1) * per).join(spaced ? " " : "");
      if (text) cues.push(`${vttTime(seg.start + i * length)} --> ${vttTime(seg.start + (i + 1) * length)}\n${plain(text)}`);
    }
  }
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

/** What was sent, checked, in order, with bits of a sentence that was cut in two put together. */
function tidyLines(input) {
  const list = (Array.isArray(input) ? input.slice(0, MAX_LINES) : [])
    .filter((l) => Number.isFinite(l?.start) && Number.isFinite(l.end) && l.start >= 0)
    .map((l) => ({ start: l.start, end: l.end, text: String(l.text ?? "").replace(/\s+/g, " ").trim().slice(0, 2000) }))
    .filter((l) => l.text)
    .map((l) => ({ start: round2(l.start), end: round2(Math.max(l.end, l.start + 0.2)), text: l.text }))
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (const line of list) {
    const before = out.at(-1);
    const open = before && !/[.?!。？！…]["”»)]?$/.test(before.text);
    if (open && line.start - before.end < 1.2 && before.text.length + line.text.length < 150) {
      before.end = Math.max(before.end, line.end);
      before.text += ` ${line.text}`;
    } else out.push(line);
  }
  // Two captions are never on screen at once.
  out.forEach((l, i) => {
    if (out[i + 1] && l.end > out[i + 1].start) l.end = Math.max(l.start + 0.1, out[i + 1].start);
  });
  return out;
}

const timed = (lines) => evenly(lines.map((s) => `[${stamp(s.start)}] ${s.text}`).join("\n"), 60_000);

async function writeSummary(env, lines, durationSec) {
  const answer = await askJson(
    env,
    'You summarise screen recordings for the people they\'re sent to. Reply with JSON only: {"summary": "2 or 3 sentences"}. Write in the same language as the transcript. Say plainly what the video shows or asks, in 2 or 3 short sentences, without "In this video".',
    `Transcript (${stamp(durationSec)} long):\n\n${timed(lines)}`,
    260,
    { hedgeMs: 5000, budgetMs: 23_000, good: (a) => typeof a.summary === "string" && a.summary.trim().length > 10 },
  );
  return clean(answer.summary, 1200);
}

const toSec = (at) => {
  const bits = String(at ?? "").split(":").map(Number);
  return bits.some((b) => !Number.isFinite(b)) ? null : bits.reduce((t, b) => t * 60 + b, 0);
};

async function writeChapters(env, lines, durationSec) {
  const tidy = (list) =>
    (Array.isArray(list) ? list : [])
      .map((c) => ({ at: toSec(c?.at), title: clean(c?.title, 80) }))
      .filter((c) => c.at !== null && c.title && c.at < durationSec)
      .sort((a, b) => a.at - b.at)
      .filter((c, i, all) => !i || c.at - all[i - 1].at >= 5)
      .slice(0, 12);
  const answer = await askJson(
    env,
    'You divide screen recordings into chapters. Reply with JSON only: {"chapters": [{"at": "m:ss", "title": "2 to 5 words"}]}. 3 to 8 chapters, in order, the first at 0:00, each starting where a new part of the video begins (use the times in the transcript). Write the titles in the same language as the transcript.',
    `Transcript (${stamp(durationSec)} long):\n\n${timed(lines)}`,
    420,
    { hedgeMs: 6000, budgetMs: 23_000, good: (a) => tidy(a.chapters).length >= 2 },
  );
  const chapters = tidy(answer.chapters);
  chapters[0].at = 0;
  return chapters;
}

const CHAPTERS_FROM_SEC = 180;

/** The captions and the transcript as files, under new names each time. */
async function putLines(env, id, lines) {
  const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const captions = `captions-${tag}.vtt`;
  const transcript = `transcript-${tag}.json`;
  const forever = "public, max-age=31536000, immutable";
  await Promise.all([
    env.VIDEOS.put(aiKey(id, captions), toVtt(lines), { httpMetadata: { contentType: "text/vtt; charset=utf-8", cacheControl: forever } }),
    putJson(env, aiKey(id, transcript), lines, forever),
  ]);
  return { captions, transcript };
}

/** Everything from an earlier run that `doc` doesn't name. Edited videos: the old words must go. */
async function tidyFiles(env, id, doc) {
  const list = await env.VIDEOS.list({ prefix: `videos/${id}/`, limit: 1000 });
  const names = list.objects.map((o) => o.key).filter((key) => /\/(ai-part-|captions-|transcript-)/.test(key));
  const old = names.filter((key) => key !== aiKey(id, doc.captions) && key !== aiKey(id, doc.transcript));
  if (old.length) await env.VIDEOS.delete(old).catch(() => {});
}

/**
 * Every line is there: saves the captions, then writes what's missing of the title, the summary and
 * the chapters. Each shows up on the share page as soon as it's ready. `answer` is called once the
 * captions are saved; the rest goes on after it, at most half a minute.
 */
async function settle(env, id, input, answer = () => {}) {
  const lines = tidyLines(input.lines);
  const durationSec = Number(input.durationSec) > 0 ? Number(input.durationSec) : (lines.at(-1)?.end ?? 0);
  const title = tidyTitle(input.title ?? "") || null;
  const base = { title, language: input.language ? clean(input.language, 20) : null, summary: null, chapters: [], empty: false };
  if (!lines.length) {
    const file = aiFile(env, id, { ...base, status: input.quota ? "quota" : "done", stage: null, empty: !input.quota, captions: null, transcript: null });
    await file.save({});
    answer();
    await tidyFiles(env, id, file.doc);
    return;
  }
  const text = lines.map((l) => l.text).join(" ");
  const count = said(text);
  const files = await putLines(env, id, lines);
  const file = aiFile(env, id, { ...base, ...files, status: "working", stage: "summary", words: count, durationSec });
  await file.save({});
  answer();
  if (input.quota) return void (await file.save({ status: "quota", stage: null }));

  const failed = [];
  const step = (name, run) =>
    run().catch((err) => {
      console.warn(`No ${name}`, err);
      failed.push(err);
    });
  const placeholder = clean(input.placeholder, 200);
  await Promise.all([
    // Too short a video for a title before Stop, or one that was never named.
    !title && placeholder && count >= 4
      ? step("title", async () => {
          const written = await writeTitle(env, text);
          await file.save({ title: written });
          await nameIt(env, id, written, placeholder);
        })
      : null,
    // A few words don't need a summary.
    count >= 25 ? step("summary", async () => void (await file.save({ summary: await writeSummary(env, lines, durationSec) }))) : null,
    count >= 60 && durationSec >= CHAPTERS_FROM_SEC ? step("chapters", async () => void (await file.save({ chapters: await writeChapters(env, lines, durationSec) }))) : null,
  ]);
  const quota = failed.some(outOfAi);
  await file.save({ status: quota ? "quota" : "done", stage: null, again: !quota && count >= 25 && !file.doc.summary });
  await tidyFiles(env, id, file.doc);
}

/** Still the automatic "Recording, 6 Dec…" title: use the written one. A renamed video keeps its name. */
async function nameIt(env, id, title, placeholder) {
  // The extension writes meta.json at about the same moment.
  for (let i = 0; i < 24; i++) {
    const meta = await readJson(env, aiKey(id, "meta.json"));
    if (meta) {
      if (meta.title === placeholder) await renameRecording(env, id, title);
      return;
    }
    await wait(500);
  }
}

/** What there is so far, at the moment of Stop. The last words follow (`settle`). */
async function saveSoFar(env, id, input) {
  const lines = tidyLines(input.lines);
  const files = lines.length ? await putLines(env, id, lines) : { captions: null, transcript: null };
  const file = aiFile(env, id, {
    ...files,
    status: "working",
    stage: "captions",
    title: tidyTitle(input.title ?? "") || null,
    language: input.language ? clean(input.language, 20) : null,
    summary: null,
    chapters: [],
    empty: false,
  });
  await file.save({});
}

/** Answers as soon as the captions are saved; what's left is finished after the answer. */
async function settleInBackground(env, id, input, ctx) {
  let answer;
  const saved = new Promise((resolve) => (answer = resolve));
  const work = settle(env, id, input, answer).catch(async (err) => {
    console.error("AI didn't finish", err);
    const current = await readJson(env, aiKey(id, "ai.json")).catch(() => null);
    await aiFile(env, id, { ...current, status: outOfAi(err) ? "quota" : current?.captions ? "done" : "failed", stage: null, again: Boolean(current?.captions) })
      .save({})
      .catch(() => {});
    answer();
  });
  if (ctx?.waitUntil) ctx.waitUntil(work);
  else await work;
  await saved;
  return json({ ok: true }, 202);
}

/** The summary and chapters again, from the transcript that's there. */
async function summaryAgain(env, id, ctx) {
  const current = await readJson(env, aiKey(id, "ai.json"));
  const lines = current?.transcript ? await readJson(env, aiKey(id, current.transcript)) : null;
  if (!lines?.length) return json({ error: "no_transcript" }, 404);
  const meta = await readJson(env, aiKey(id, "meta.json"));
  return settleInBackground(env, id, { lines, title: current.title, language: current.language, durationSec: meta?.durationSec ?? current.durationSec }, ctx);
}

// ---- Extension 0.19 and older: this Worker keeps the pieces until Stop -----------------------

async function parts(env, id) {
  const list = await env.VIDEOS.list({ prefix: `videos/${id}/ai-part-`, limit: 1000 });
  const all = await Promise.all(list.objects.map((o) => readJson(env, o.key)));
  return all.filter(Boolean).sort((a, b) => a.n - b.n);
}

/** POST /api/ai/<id>/part?n=…&start=…  One piece of speech while recording. */
async function keepPart(env, id, n, start, body) {
  const ai = (await readJson(env, aiKey(id, "ai.json"))) ?? {};
  const piece = await transcribe(env, body, start, ai.language);
  await putJson(env, aiKey(id, `ai-part-${pad4(n)}.json`), { n, start, ...piece });
  let title = ai.title ?? null;
  if (!title) {
    const sofar = (await parts(env, id)).map((p) => p.text).join(" ");
    if (said(sofar) >= TITLE_AFTER_WORDS) title = await writeTitle(env, sofar).catch(() => null);
  }
  const language = ai.language ?? piece.language;
  if (!ai.status || language !== ai.language || title !== (ai.title ?? null)) {
    await aiFile(env, id, { ...ai, status: "working", stage: "listening", language, title }).save({});
  }
  return json({ ok: true, title });
}

/** POST /api/ai/<id>/finish?n=…&start=…&placeholder=…  After Stop, with the last piece (if any). */
async function finishParts(env, id, url, body, ctx) {
  const n = Number(url.searchParams.get("n"));
  const start = Number(url.searchParams.get("start"));
  const run = async () => {
    const last =
      body.byteLength && body.byteLength <= MAX_PIECE_BYTES && url.searchParams.has("n") && Number.isInteger(n) && Number.isFinite(start)
        ? await transcribe(env, body, start, null, true).catch((err) => {
            console.warn("The last words are missing", err);
            return null;
          })
        : null;
    const [pieces, ai] = await Promise.all([parts(env, id), readJson(env, aiKey(id, "ai.json"))]);
    const lines = [...pieces, ...(last ? [last] : [])].flatMap((p) => p.segments);
    await settle(env, id, { lines, title: ai?.title, language: ai?.language ?? last?.language, placeholder: url.searchParams.get("placeholder") });
  };
  const work = run().catch(async (err) => {
    console.error("AI didn't finish", err);
    await aiFile(env, id, { status: outOfAi(err) ? "quota" : "failed", stage: null }).save({}).catch(() => {});
  });
  if (ctx?.waitUntil) ctx.waitUntil(work);
  else await work;
  return json({ ok: true }, 202);
}

// ---- Routes ----------------------------------------------------------------------------------

/**
 * POST /api/ai/<id>/…
 *   start    is it on? Asked when a recording starts (version 11)
 *   part     a piece of speech as WAV: ?start=<seconds>&live=1[&lang=en][&fast=1] -> { segments, language }
 *   title    { text } -> { title }
 *   lines    { lines, language, title, done, durationSec, placeholder, quota }: what's said so far, then everything
 *   summary  the summary and chapters again
 *   finish   extension 0.19 and older
 */
async function handleAi(request, env, path, url, ctx) {
  const [id, action] = path.slice("/api/ai/".length).split("/");
  if (!VIDEO_ID.test(id || "") || request.method !== "POST" || !["start", "part", "title", "lines", "summary", "finish"].includes(action)) return json({ error: "not_found" }, 404);
  if (!env.AI) return json({ error: "no_ai" }, 501);
  if (!(await aiAllowed(env, request.url))) return json({ error: "plan" }, 403);
  try {
    if (action === "start") return json({ ok: true, version: VERSION });
    if (action === "summary") return await summaryAgain(env, id, ctx);
    if (action === "title" || action === "lines") {
      const input = await request.json().catch(() => null);
      if (!input || typeof input !== "object") return json({ error: "bad_request" }, 400);
      if (action === "title") return json({ title: said(String(input.text ?? "")) >= 4 ? await writeTitle(env, String(input.text)) : null });
      if (input.done) return await settleInBackground(env, id, input, ctx);
      await saveSoFar(env, id, input);
      return json({ ok: true });
    }
    const body = await request.arrayBuffer();
    if (action === "finish") return await finishParts(env, id, url, body, ctx);
    const start = Number(url.searchParams.get("start"));
    if (!Number.isFinite(start) || start < 0) return json({ error: "bad_part" }, 400);
    if (!body.byteLength || body.byteLength > MAX_PIECE_BYTES) return json({ error: "bad_audio" }, 400);
    if (url.searchParams.get("live")) {
      const lang = url.searchParams.get("lang");
      const piece = await transcribe(env, body, start, /^[a-z]{2,3}$/.test(lang ?? "") ? lang : null, url.searchParams.get("fast") === "1");
      return json({ segments: piece.segments, language: piece.language, sure: piece.sure });
    }
    const n = Number(url.searchParams.get("n"));
    if (!Number.isInteger(n) || n < 0 || n > 9999) return json({ error: "bad_part" }, 400);
    return await keepPart(env, id, n, start, body);
  } catch (err) {
    if (outOfAi(err)) {
      // Older extensions stop here, so note it for whoever opens the video.
      if (action === "part" && !url.searchParams.get("live")) await aiFile(env, id, { status: "quota", stage: null }).save({}).catch(() => {});
      return json({ error: "quota" }, 429);
    }
    console.error(`AI ${action} failed`, err);
    return json({ error: "ai_failed" }, 502);
  }
}

const worker = {
  async fetch(request, rawEnv, ctx) {
    count("requests");
    const env = { ...rawEnv, VIDEOS: countedBucket(rawEnv.VIDEOS) };
    if (env.DB && ctx?.waitUntil && Date.now() - tally.lastWrite > 30_000) {
      ctx.waitUntil(writeTally(env).catch((err) => console.error("Could not save usage", err)));
    }
    return route(request, env, ctx);
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = decodeURIComponent(url.pathname);
  const method = request.method;

  if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (path === "/health") return json({ ok: true, version: VERSION, live: Boolean(env.INBOX), ai: Boolean(env.AI) });
  if (path === "/live" && method === "GET") return handleLive(request, env, url);
  // Asked by media.showthrough.com before it answers from its cache. Older versions say 404.
  if (path.startsWith("/lock/") && method === "GET") {
    const id = path.slice("/lock/".length);
    return VIDEO_ID.test(id) ? json({ locked: (await lockOf(env, id)).locked }) : json({ error: "not_found" }, 404);
  }

  if (path.startsWith("/api/")) {
    if (!authorized(request, env)) {
      const member = await memberFor(request, env).catch(() => null);
      if (member) return memberRoute(request, env, path, url, member, ctx);
      return json({ error: "unauthorized" }, 401);
    }
    if (path === "/api/members" || path.startsWith("/api/members/")) return handleMembers(request, env, path);
    if (path === "/api/import" && (method === "GET" || method === "HEAD")) return importFetch(request, url);

    if (path === "/api/videos" && method === "GET") {
      const [videos, stats] = await Promise.all([listRecordings(env), counts(env).catch(() => ({}))]);
      return json({ videos: videos.map((v) => ({ ...v, ...(stats[v.id] ?? { views: 0, comments: 0, reactions: 0 }) })) });
    }
    if ((path === "/api/search" || path.startsWith("/api/videos/") || path.startsWith("/api/folders") || path === "/api/personal") && !env.DB) {
      return json({ error: "no_database" }, 501);
    }
    if (path === "/api/usage" && method === "GET") {
      if (!env.DB) return json({ error: "no_database" }, 501);
      return json(await usage(env));
    }
    if (path === "/api/search" && method === "GET") {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 8, 1), 50);
      const q = url.searchParams.get("q") || "";
      const [videos, folders] = await Promise.all([searchRecordings(env, q, limit), searchFolders(env, q, 5)]);
      return json({ videos, folders });
    }
    if (path === "/api/folders" || path.startsWith("/api/folders/")) return handleFolders(request, env, path);
    if (path === "/api/personal") return handlePersonal(request, env, url);
    if (path === "/api/avatar" || path.startsWith("/api/avatar/")) {
      if (!env.DB) return json({ error: "no_database" }, 501);
      return handleAvatar(request, env, url, path);
    }
    if (path.startsWith("/api/videos/")) return handleVideo(request, env, path.slice("/api/videos/".length));
    if (path.startsWith("/api/access/")) return handleAccess(request, env, path);
    if (path.startsWith("/api/social/")) return handleSocial(request, env, path);
    if (path.startsWith("/api/ai/")) return handleAi(request, env, path, url, ctx);
    if (path === "/api/notifications" || path === "/api/notifications/read") return handleNotifications(request, env, path, url);

    if (path.startsWith("/api/upload/")) {
      const key = path.slice("/api/upload/".length);
      if (!FILE.test(key)) return json({ error: "bad_key" }, 400);
      if (method === "PUT") {
        const body = await request.arrayBuffer();
        await env.VIDEOS.put(key, body, {
          httpMetadata: {
            contentType: request.headers.get("content-type") || "application/octet-stream",
            cacheControl: request.headers.get("cache-control") || undefined,
          },
        });
        // The upload has succeeded either way; a database hiccup must not fail it.
        await afterUpload(env, key, method, body).catch((err) => console.error("Could not update D1", err));
        return json({ ok: true, size: body.byteLength });
      }
      if (method === "DELETE") {
        await env.VIDEOS.delete(key);
        await afterUpload(env, key, method).catch((err) => console.error("Could not update D1", err));
        return json({ ok: true });
      }
    }
    return json({ error: "not_found" }, 404);
  }

  // A profile photo: public, cached for a year (its address changes with each new photo).
  if ((method === "GET" || method === "HEAD") && /^\/profile\/[A-Za-z0-9_-]{1,100}\.webp$/.test(path)) {
    const object = await env.VIDEOS.get(path.slice(1));
    if (!object) return new Response("Not found", { status: 404, headers: CORS });
    const headers = new Headers(CORS);
    object.writeHttpMetadata(headers);
    headers.set("content-type", "image/webp");
    headers.set("cache-control", "public, max-age=31536000, immutable");
    return new Response(method === "HEAD" ? null : object.body, { headers });
  }

  if ((method === "GET" || method === "HEAD") && path.startsWith("/videos/")) {
    const passed = PASS_FILE.exec(path.slice(1));
    const key = passed ? `videos/${passed[1]}/${passed[3]}` : path.slice(1);
    if (!FILE.test(key)) return json({ error: "not_found" }, 404);
    const access = await mayWatch(env, key.split("/")[1], passed?.[2]);
    // The same answer whether the file exists or not.
    if (!access.ok) return json({ error: "private" }, 403);
    const object = method === "HEAD" ? await env.VIDEOS.head(key) : await env.VIDEOS.get(key);
    if (!object) {
      return new Response("Not found", { status: 404, headers: { ...CORS, "cache-control": "no-store" } });
    }
    const headers = new Headers(CORS);
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    if (!headers.has("cache-control")) headers.set("cache-control", "public, max-age=60");
    if (access.locked) headers.set("cache-control", privateCache(headers.get("cache-control")));
    return new Response(method === "HEAD" ? null : object.body, { headers });
  }

  return json({ error: "not_found" }, 404);
}

export default worker;
