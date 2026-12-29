# Showthrough web app

Next.js site and dashboard for Showthrough, hosted on Cloudflare Workers. See `README.md` for setup and for what works differently there ("Hosting") and `BRAND.md` for design.

## Working in parallel

Several Claude sessions may be working on this repo at once, each in its own worktree and branch.

- In a new worktree, run `npm install` first. `.env.local` is copied in automatically.
- Stay on your own branch. Don't merge or push to `main` unless Harsh asks.
- Stick to the task you were given. If it needs a change to a widely shared file, say so in your summary.
- `npm run dev` uses port 3000, and sign-in only works on that port. If another session is using it, don't stop that one. Use another port for pages that don't need sign-in, or ask.
- The local database may be the live one. Don't run migrations, or change or delete data, without asking.

## Rules

- When you edit the home, pricing, privacy or terms page, update every language version (English, `/de`, `/fr`, `/ja`).
- Never commit secrets or anything from `.env.local`. This code is public.
- Before you say you're done, run `npm run lint` and `npm run build`.
