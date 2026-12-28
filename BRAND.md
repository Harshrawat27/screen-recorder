# Showthrough brand guidelines

The live version, with every token and component rendered in both themes, is at **/brand** (not indexed).
Tokens live in `app/globals.css`; shared components in `components/ui.tsx`.

## Name and voice

- **Showthrough**, one word, capital S. Never "ShowThrough" or "Show Through".
- Tagline: *Screen recording you own.* Headline line: *Show it once. Skip the meeting.*
- In a sentence: "Send me a Showthrough." The product records; people *share a link*.
- Voice: plain, direct, a little warm. Say what happens ("The link is copied the moment you stop"), not what the system does.
- Sentence case everywhere. No all-caps labels, no exclamation marks in the UI, no "→" on buttons.
- Errors say what happened and how to fix it. Empty states invite the next action ("Record your first video").

## Color

Orange is a **signal**: the recording state, progress bars, a single key number, and at most one special call to action. Buttons are black and white.
Everything else is built from neutrals. Never use orange for large backgrounds or decoration.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `brand` | `#F35733` | `#F35733` | One special call to action, recording dot, progress, focus ring |
| `brand-hover` | `#E1441F` | `#FF6E4D` | Hover on orange |
| `brand-soft` | `#FEEDE8` | orange at 14% | Badges, icon backgrounds, selected rows |
| `brand-ink` | `#C2381A` | `#FF8466` | Orange text and links (passes AA) |
| `on-brand` | `#18181B` | `#18181B` | Text on orange fills |
| `canvas` | `#FAFAFA` | `#080808` | Page background |
| `surface` | `#FFFFFF` | `#111111` | Cards, panels, inputs, menus |
| `sunken` | `#F2F2F2` | `#1A1A1A` | Wells, skeletons, hover fills, slider tracks |
| `line` / `line-strong` | `#E1E1E1` / `#CFCFCF` | `#2D2D2D` / `#3D3D3D` | Borders, dividers |
| `text` | `#18181B` | `#F4F4F5` | Primary text |
| `muted` | `#5B5B63` | `#A6A6AE` | Secondary text |
| `faint` | `#76767E` | `#8A8A92` | Captions, hints, timestamps |
| `stage` | `#1C1C1F` | `#000000` | Frame behind any video, in both themes |

**Why ink text on orange buttons:** white on `#F35733` is only 3.4:1 contrast and fails accessibility for normal-size text. Ink on it is 5.2:1. Keep it.

In code, use the token names (`bg-brand`, `text-muted`, `border-line`), never hex values. Dark mode then works automatically.

## Typography

**Newsreader** for headings (`h1`–`h4`, medium weight, slight negative tracking) and **Instrument Sans** for body text, buttons and UI. Both are self-hosted in `app/fonts`. Use `font-display` to put Newsreader on a non-heading element. Tabular numbers for timers and prices: `.tabular`.

| Style | Size / weight / tracking | Use |
| --- | --- | --- |
| Display | 64 (44 on mobile) / 700 / -4% | Homepage hero only |
| Heading 1 | 48 (36 on mobile) / 700 / -3% | Section and page titles |
| Heading 2 | 28 / 700 / -2% | Dashboard page titles, panel titles |
| Heading 3 | 20 / 700 / -1% | Card and step titles |
| Body large | 18 / 400 / 1.6 line height | Intros under headings |
| Body | 16 / 400 / 1.6 | Default text |
| Label | 14 / 600 | Buttons, form labels, nav |
| Caption | 12 / 400 | Timestamps, fine print |

Keep reading text under ~75 characters per line (`max-w-[48ch]` to `max-w-[62ch]`).

## Shape and space

- Radius: **10px** controls (buttons, inputs), **16px** cards and thumbnails, **24px** large panels and video frames. Pills are fully round.
- Borders before shadows. Use `shadow-pop` only for things that float: menus, the recording pill, toasts, the hero mock.
- Spacing on a 4px grid. Sections: 96px vertical on desktop. Page gutters: 20px mobile, 32px desktop. Max width 1152px (`max-w-6xl`).

## Components

Use `buttonClass(variant, size)` from `components/ui.tsx`:

- `primary`: ink fill, black in light mode and white in dark mode. The main action on a screen (Record, Join the beta, Save).
  Every primary button also carries the `btn-primary` finish (added automatically by `buttonClass`): a soft light along the top edge, a thin shade along the bottom and a small drop shadow, so it looks raised. If you hand-style a primary button, add the `btn-primary` class.
- `brand`: orange. Reserved for one special call to action; don't use it elsewhere.
- `secondary`: surface with a hairline (Copy link, Cancel next to a primary).
- `ghost`: text only (navigation, tertiary actions).
- Sizes `sm` (36px), `md` (44px), `lg` (52px).

Also: `Card`, `Pill` (`neutral` or `brand`), `LogoMark`, `ThemeToggle`. Inputs: 44px tall, `rounded-control`, `border-line`, orange border and soft ring on focus.

## Motion

Only the recording dot loops. Everything else moves in response to the user (menus opening, a toast confirming "Link copied"), 150–300ms, and respects reduced-motion settings.

## Logo

The mark is a white "record" dot with a soft white halo, centred on the orange (#F35733) tile. It echoes the pulsing dot on the site. Use it with the wordmark in Instrument Sans Bold. Minimum size 16px. Don't recolor the tile or the dot, outline it, or place it on orange.

- In the UI: `LogoMark` (flat shapes, crisp at any size).
- Browser tab and home-screen icons: `app/icon.svg` (detailed: shaded tile, faint grain, highlight and soft shadow on the dot), with `app/favicon.ico` and `app/apple-icon.png` rendered from it.

## The app

Everything people use after the website: the dashboard, settings, share pages, both editors, sign in and setup. It is quieter than the website on purpose, because people look at it all day and the videos should be the loudest thing on the screen.

**How it switches on.** Put `data-ui="app"` on the page's outermost element. `:root:has([data-ui="app"])` in `app/globals.css` then gives the whole document (popups too) the app's colors, corners and type. Add `data-lights="off"` for the editors, which are dark for everyone. The website's own values don't change.

**Rules**

- **Orange is a light, not a color.** Only for: recording, live, unread, "this needs you", and now (the playhead, the player's position). `Light` draws it. Never on buttons, links or decoration.
- **Ink does the work.** The main button is black (white in dark). One per screen: what most people came to do.
- **Buttons stand up a little.** Black, white and red ones have a soft light on top and a small shade below, go down when pressed and lie flat when they can't be used. Text buttons and dashed ones stay flat. The look is one marked block in `app/globals.css` (RAISED BUTTONS); `btn` adds it.
- **A share page can wear its owner's logo and colors.** Two colors, everything else is mixed from them (`lib/page-theme.ts`), and text stays at 4.5:1 or better. Only the page itself: popups, menus and the dashboard keep ours. So on share pages never write a color, only the variables.
- **A dashed edge means "add something here"**: New folder, Invite, Add a cut. `btn("new")`.
- **The picture first.** A video is its picture, its name and one quiet line. No box around it.
- **People are circles, organizations are rounded squares.** `Face` and `OrgMark`.
- **Say less.** A setting is a name and at most one short line. No paragraphs that explain the screen. Numbers use `tabular`.
- **The same thing has the same name and the same icon everywhere.** Icons are Lucide, one line weight, in `components/app/icon.tsx`.

**Color.** `canvas` is the page, `surface` floats above it (popups, menus, fields), `ground` is the sidebar and quiet strips, `sunken` is hover and selected. Lines: `line` between things, `line-strong` around buttons, `control` around fields. Text: `text`, `muted`, `faint` (still readable on every one of these).

**Type.** Instrument Sans only; Newsreader stays on the website. `text-display` 28/34 for sign in and setup, `text-title` 20/26 for a video's name, `text-heading` 16/22 for sections, 14/20 for everything else, `text-small` 13/18 for second lines. Weights 400, 500 and 600.

**Shape.** 8px buttons and fields, 12px cards and pictures, 16px popups. Buttons are 36px tall, 28 in rows, 44 when they are the only thing on the page. 4px grid.

**Where things are**

- `components/app/ui.tsx`: `btn`, `iconBtn`, `input`, `radio`, `checkbox`, `Row`, `Rows`, `Section`, `Badge`, `Meter`, `Notice`, `Empty`, `Field`, `tab`, `segment`. Use these before styling anything by hand.
- `components/app/focus.tsx`: pages with one thing to do (sign in, join, connect).
- `components/app/editor.tsx`: the rail, panels, sliders and timeline both editors share.
- `components/app/player-controls.tsx`: the player on share pages and in embeds.
- The sidebar and the top bar are part of the frame (`app/(main)/dashboard/layout.tsx`), so they stay put while pages change. Pages and loading screens draw only what's under them. Links between dashboard pages use `PlaceLink`, which moves the heading and the sidebar the moment it's pressed.
- Settings are a popup over the page you were on (`app/(main)/dashboard/@settings`), opened from your name at the bottom of the sidebar. The sidebar never changes. On phones it fills the screen.
