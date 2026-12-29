# Website

Marketing site plus the pages the Cloudflare OAuth app needs (`/privacy`, `/terms`, `/auth/callback`).
Next.js, hosted on Cloudflare Workers.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build
```

Product name, domain, price and contact email live in `lib/site.ts`.

## Hosting

Two Workers in the Cloudflare account that has showthrough.com, made from one build (`@opennextjs/cloudflare`):

| Worker | Where it runs | What it does |
| --- | --- | --- |
| `showthrough-front` (`cloudflare/front.mjs`) | Nearest the visitor | Files, finished pages (blog, guides, legal), `/ingest`. Passes the rest on. |
| `showthrough-app` (`cloudflare/app.jsonc`) | Next to the Neon database, in Ohio | The website itself. Only the front can reach it. |

```sh
npm run cloudflare:build         # build only
npm run cloudflare:try           # run that build here, on Cloudflare's runtime (keys in cloudflare/.dev.vars)
npm run cloudflare:deploy:test   # build and put it on test.showthrough.com
npm run cloudflare:deploy        # build and put it live
```

Things that work differently from a normal server, so keep them in mind when changing code:

- **Database:** through Hyperdrive, with its caching **off** (`--caching-disabled`). Every request has its own pool (`lib/pool.ts`).
- **Shared between requests:** only finished values, never a promise or a connection. Use `memo` (`lib/memo.ts`) or `once` (`lib/once.ts`).
- **After the answer is sent** only work inside `after()` is sure to finish.
- **No reading files** while running. `scripts/pack-worker.mjs` puts the video Worker into the code.
- **Our own pictures** shown with `<Image>` are resized at build time. A new folder of them goes in `lib/image-sizes.mjs`.
- **No `revalidate`:** nothing is kept between requests except in memory. Finished pages change with a deploy.
- **Tables** are made on first use and written down in `site_tables` (`lib/tables.ts`).

The code still runs on any Node server (`npm run build`, `npm start`), Vercel included.

### Database and keys

Once for each site. The test one takes its values from `.env.local`, the live one from `.env.live`; neither is in git, and nothing prints them.

```sh
npm run cloudflare:database:test   # makes the Hyperdrive; needs TEST_DATABASE_URL, a Neon branch and never the real data
npm run cloudflare:deploy:test
npm run cloudflare:keys:test       # after the first deploy, and whenever a key changes
```

Without `:test` the same three are for the live site. The first time, use these instead:

```sh
npm run cloudflare:prepare   # checks the keys, uploads everything, shows it on check.showthrough.com; www doesn't change
npm run cloudflare:switch    # moves www.showthrough.com and showthrough.com to it
```

Going back to Vercel: in Cloudflare, Workers → `showthrough-front` → Domains, remove both domains. Then DNS → Records, add `CNAME www` and `CNAME @`, both to the project's `vercel-dns` address (Vercel → the project → Domains), **DNS only**.

 `NEXT_PUBLIC_…` values are read from `.env.local` when the site is built. `KEY_ENCRYPTION_SECRET` must never change, or saved upload keys can't be read any more.

## Accounts (Better Auth + Google)

Sign-in lives at `/login`; `/dashboard` requires a session. Config is in `lib/auth.ts`, the API at `app/api/auth/[...all]`.

Environment variables (`.env.local` locally; see Hosting for the live ones):

| Name | Local | Production |
| --- | --- | --- |
| `DATABASE_URL` | Neon connection string | same |
| `BETTER_AUTH_SECRET` | random, `openssl rand -base64 32` | a different random value |
| `BETTER_AUTH_URL` | `http://localhost:3000` | `https://www.showthrough.com` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | from Google Cloud Console | same |

Google OAuth client (Web application) → Authorized redirect URIs:
`http://localhost:3000/api/auth/callback/google` and `https://www.showthrough.com/api/auth/callback/google`.

Create or update the auth tables in the database (reads `.env.local`):

```sh
npx auth@latest migrate
```

## Connect Cloudflare (how setup works)

1. Dashboard → **Connect Cloudflare** sends the user to Cloudflare's Allow screen (OAuth with PKCE, no client secret).
2. Cloudflare returns to `/auth/callback`. The page posts the one-time code to `/api/cloudflare/connect`, which (in that one request) swaps it for an access token and, in the user's account:
   - creates the private R2 bucket `showthrough-videos` (or reuses it),
   - deploys the video Worker `showthrough` from `worker/video-worker.mjs`, with the bucket bound and a fresh upload key,
   - registers a workers.dev subdomain if the account has none, and turns it on for the Worker.
   The token is then dropped. We store only: account id/name, the subdomain ("space"), the Worker URL, the bucket name and the upload key (table `workspace`, or `organization_workspace` for an added organization; created automatically).

   An organization added with the Business plan gets names of its own (`showthrough-halden`, `showthrough-videos-halden`; see `lib/cloudflare-names.ts`), also when it's in the same account as another. They're checked to be free and kept in the database before anything is made, and never change. `lib/cloudflare-connect.ts` has the rules.

3. `/extension/connect` hands the upload settings to the extension (its content script reads them from the page). No keys to copy.
4. Share links are `/v/<space>/<id>`; video streams from `https://media.showthrough.com/<space>/…` (see `../media-proxy`).

Extra environment variables:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_CLOUDFLARE_CLIENT_ID` | Client ID of the Cloudflare OAuth client |
| `NEXT_PUBLIC_MEDIA_URL` | `https://media.showthrough.com` |
| `NEXT_PUBLIC_CLOUDFLARE_SCOPES` | Optional. Default `account-settings.read workers-scripts.admin workers-r2.write` |

If Cloudflare rejects a scope name, list the real ones with `GET https://api.cloudflare.com/client/v4/oauth/scopes` and set `NEXT_PUBLIC_CLOUDFLARE_SCOPES`.

## Business plan

Its three Dodo products are in `lib/products.ts`, like the other plans. Set these variables only to use other products, for example in test mode.

| Name | Product |
| --- | --- |
| `DODO_BUSINESS_PRODUCT` | Business, $199 |
| `DODO_BUSINESS_FROM_TEAM_PRODUCT` | From Team to Business, $120 |
| `DODO_BUSINESS_FROM_INDIVIDUAL_PRODUCT` | From Individual to Business, $160 |

Each one needs a Mac license key in Dodo with its own number of activations: 30, 23 and 27.
