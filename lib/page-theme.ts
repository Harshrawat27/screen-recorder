// How a customer's own share page looks: which parts are on it, its logo and its colors. Plain
// functions (no server code), shared by the page, which the server paints, and the small preview in
// "Customize page". What's saved for each video is in lib/page-look.ts.

// ---- The parts of the page -----------------------------------------------------------------------

export const PARTS = [
  { key: "comments", name: "Comments" },
  { key: "transcript", name: "Transcript" },
  { key: "summary", name: "Summary" },
  { key: "reactions", name: "Reactions" },
  { key: "chapters", name: "Chapters" },
  { key: "date", name: "Date and views" },
] as const;
export type Part = (typeof PARTS)[number]["key"];
export type Show = Record<Part, boolean>;

export const SHOW_ALL: Show = { comments: true, transcript: true, summary: true, reactions: true, chapters: true, date: true };
/** A screenshot has no sound, so nothing is written from it. */
export const SHOT_PARTS: readonly Part[] = ["comments", "reactions", "date"];

export type PageColors = { background: string; button: string };

export type PageLogo = {
  id: string;
  url: string;
  width: number;
  height: number;
  /** How light its ink is, from black to white, in percent. Null: it isn't see-through, so it reads on anything. */
  tones: number[] | null;
};

/** What people see. */
export type PageLook = {
  /** Null: ours. */
  logo: PageLogo | null;
  /** Null: our theme, light or dark as the viewer likes it. */
  colors: PageColors | null;
  show: Show;
};
export const OUR_LOOK: PageLook = { logo: null, colors: null, show: SHOW_ALL };

/** What's chosen for one video or folder. Null, or left out of `show`: nothing chosen, it follows the default. */
export type LookChoice = {
  /** A logo's id, or "none" for ours. */
  logo: string | null;
  theme: "ours" | "own" | null;
  /** Kept while our theme is on, to go back to. */
  colors: PageColors | null;
  show: Partial<Show>;
};
export const NO_CHOICE: LookChoice = { logo: null, theme: null, colors: null, show: {} };

/** What "Your own" starts with. */
export const FIRST_COLORS: PageColors = { background: "#e4efd3", button: "#17493a" };
export const FOLDER_COLORS: PageColors = { background: "#12303b", button: "#e9dcc3" };

/**
 * A choice on top of what it follows: a video on its folder, a folder on ours. The logo, the theme and
 * every switch follow by themselves. `logo`: the picture of the chosen one.
 */
export const lookOn = (base: PageLook, choice: LookChoice, logo: PageLogo | null): PageLook => ({
  logo: choice.logo === null ? base.logo : choice.logo === "none" ? null : logo,
  colors: choice.theme === null ? base.colors : choice.theme === "ours" ? null : (choice.colors ?? base.colors),
  show: { ...base.show, ...choice.show },
});

/** What a popup is changing. A logo without an id was just added and isn't saved yet. */
export type Look = { logo: { id: string | null } | null; own: boolean; colors: PageColors; show: Show };
const sameTheme = (a: Look, b: Look) => a.own === b.own && (!a.own || (a.colors.background === b.colors.background && a.colors.button === b.colors.button));

/**
 * What to save for `look` on top of `base`. What's the same as the base isn't chosen, so it keeps
 * following it. What nobody touched since the popup opened (`before`) stays as it was saved.
 */
export function choiceFor(look: Look, base: Look, before: { look: Look; choice: LookChoice } | null, keepColors: boolean): LookChoice {
  const logo = look.logo ? (look.logo.id ?? "new") : null;
  const theme = before && sameTheme(look, before.look) ? before.choice.theme : sameTheme(look, base) ? null : look.own ? "own" : "ours";
  const show: Partial<Show> = {};
  for (const { key } of PARTS) {
    if (before && look.show[key] === before.look.show[key]) {
      if (before.choice.show[key] !== undefined) show[key] = before.choice.show[key];
    } else if (look.show[key] !== base.show[key]) show[key] = look.show[key];
  }
  return {
    logo: before && logo === (before.look.logo?.id ?? null) ? before.choice.logo : logo === (base.logo?.id ?? null) ? null : (logo ?? "none"),
    theme,
    colors: theme === "own" || keepColors ? look.colors : null,
    show,
  };
}
/** Everything follows. (Colors that are only kept for later don't count.) */
export const followsAll = ({ logo, theme, show }: LookChoice) => logo === null && theme === null && !Object.keys(show).length;

// ---- Colors ----------------------------------------------------------------------------------------

/** The only thing accepted as a color: it ends up in the page's styles. */
export const isColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/.test(value);

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (color: Rgb) => `#${color.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** `share` (0 to 1) of `a`, the rest of `b`. */
const mix = (a: string, b: string, share: number) => {
  const from = rgb(b);
  return hex(rgb(a).map((v, i) => v * share + from[i] * (1 - share)) as Rgb);
};

function luminance(color: string) {
  const [r, g, b] = rgb(color).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast, 1 to 21. */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const READABLE = 4.6; // 4.5 is the rule; a little over it, for rounding
const BLACK = "#171717";
const WHITE = "#ffffff";

/** Black or white, whichever reads on this color. On a middle tone our soft black isn't enough: then it's full black. */
export function textOn(color: string) {
  if (contrast(WHITE, color) >= contrast("#000000", color)) return WHITE;
  return contrast(BLACK, color) >= 5.5 ? BLACK : "#000000";
}

/** The first of these colors that `ok` accepts, otherwise the last one. */
const first = (colors: string[], ok: (color: string) => boolean) => colors.find(ok) ?? colors[colors.length - 1];
const steps = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => (from + Math.sign(to - from) * i) / 100);

/**
 * Every color of the page, mixed from the two someone picked, as the CSS variables our own theme sets
 * (app/globals.css). All text on it stays at 4.5:1 or better, whatever they picked.
 */
export function themeVars({ background, button }: PageColors): Record<`--${string}`, string> {
  const text = textOn(background);
  const light = text !== WHITE; // a light page, with dark text
  const other = light ? WHITE : "#000000";
  const reads = (color: string) => contrast(text, color) >= READABLE;
  // Hover, selected and quiet strips lean towards the text. On a middle tone that costs too much
  // contrast, so there they lean the other way.
  const quiet = (share: number) => first([...steps(share, 4).map((s) => mix(text, background, s)), mix(other, background, 0.12)], reads);
  const sunken = quiet(9);
  const ground = quiet(5);
  // Fields and the reactions: a little lighter than the page.
  const surface = first([...steps(12, 4).map((s) => mix(WHITE, background, s)), mix(other, background, 0.08)], reads);
  const under = [background, surface, sunken, ground];
  const onAll = (color: string) => under.every((c) => contrast(color, c) >= READABLE);
  const softer = (share: number) => first(steps(share, 100).map((s) => mix(text, background, s)), onAll);
  const colored = (color: string) => first(steps(0, 100).map((s) => mix(text, color, s)), onAll);

  const label = textOn(button);
  const labelReads = (color: string) => contrast(label, color) >= READABLE;
  const hover = first([...steps(12, 4).map((s) => mix(label, button, s)), mix(label === WHITE ? "#000000" : WHITE, button, 0.12)], labelReads);
  // The light on top of a raised button may not wash out its words: a middle tone gets only the shade.
  const roomy = contrast(label, button) >= 6;
  const dim = label === WHITE;
  const raise = dim
    ? roomy
      ? "linear-gradient(180deg, rgb(255 255 255 / 0.14), rgb(255 255 255 / 0) 55%)"
      : "linear-gradient(180deg, rgb(0 0 0 / 0) 30%, rgb(0 0 0 / 0.14))"
    : `linear-gradient(180deg, rgb(255 255 255 / 0.4), rgb(${roomy ? "0 0 0 / 0.05" : "255 255 255 / 0"}))`;
  // A button in the color of the page still has an edge.
  const edge = contrast(button, background) < 1.5 ? `, 0 0 0 1px ${mix(text, background, 0.34)}` : "";
  const strong = mix(text, background, 0.28);

  return {
    "--canvas": background,
    "--surface": surface,
    "--ground": ground,
    "--sunken": sunken,
    "--line": mix(text, background, 0.14),
    "--line-strong": strong,
    "--control": first(steps(52, 100).map((s) => mix(text, background, s)), (color) => contrast(color, background) >= 3.1),
    "--text": text,
    "--muted": softer(80),
    "--faint": softer(74),

    "--brand": button,
    "--brand-hover": hover,
    "--brand-soft": sunken,
    "--brand-ink": text,
    "--on-brand": label,

    "--danger": colored(light ? "#be123c" : "#fb7185"),
    "--success": colored(light ? "#0f7a55" : "#4cc38a"),
    // The same for every viewer, light or dark.
    "--stage": "#0e0e0e",
    "--signal": "#f35733",
    "--playhead": WHITE,
    "--playhead-glow": "rgb(255 255 255 / 0.3)",

    // Raised buttons (app/globals.css), in these colors.
    "--raise-ink": raise,
    "--raise-ink-edge":
      (dim
        ? "inset 0 1px 0 rgb(255 255 255 / 0.28), inset 0 -1px 0 rgb(0 0 0 / 0.35), 0 1px 2px rgb(0 0 0 / 0.18), 0 4px 12px -4px rgb(0 0 0 / 0.25)"
        : light
          ? "inset 0 1px 0 rgb(255 255 255 / 0.7), inset 0 -1px 0 rgb(0 0 0 / 0.16), 0 1px 2px rgb(0 0 0 / 0.16), 0 4px 12px -4px rgb(0 0 0 / 0.24)"
          : "inset 0 1px 0 rgb(255 255 255 / 0.7), inset 0 -1px 0 rgb(0 0 0 / 0.2), 0 1px 2px rgb(0 0 0 / 0.4), 0 4px 14px -4px rgb(0 0 0 / 0.6)") + edge,
    "--press-ink": dim ? "linear-gradient(180deg, rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.08))" : "linear-gradient(180deg, rgb(0 0 0 / 0.12), rgb(255 255 255 / 0.2) 60%)",
    "--press-ink-edge": (dim ? "inset 0 2px 3px rgb(0 0 0 / 0.55), inset 0 -1px 0 rgb(255 255 255 / 0.22)" : "inset 0 2px 3px rgb(0 0 0 / 0.35)") + edge,
    "--raise-line": light ? "linear-gradient(180deg, rgb(255 255 255 / 0.2), rgb(255 255 255 / 0))" : "none",
    "--raise-line-edge": "inset 0 1px 0 rgb(255 255 255 / 0.12), 0 1px 2px rgb(0 0 0 / 0.12)",
  };
}

/** "dark" or "light", for the browser's own parts of the page (scroll bars). */
export const schemeOf = (colors: PageColors) => (textOn(colors.background) === WHITE ? "dark" : "light");
/** Whether words on the buttons are light: the check mark in a box is drawn, so it can't use a variable. */
export const lightLabel = (colors: PageColors) => textOn(colors.button) === WHITE;

// ---- Logos -----------------------------------------------------------------------------------------

/** On the page a logo is never larger than this. */
export const LOGO_BOX = { width: 180, height: 32 };
/** Around a logo that gets a plate, inside that box. */
export const PLATE_PAD = { x: 10, y: 4 };

/** How large a logo is drawn: all of it, in this box, never enlarged. */
export function logoSize(logo: { width: number; height: number }, plate = false, box = LOGO_BOX) {
  const [width, height] = [box.width - (plate ? 2 * PLATE_PAD.x : 0), box.height - (plate ? 2 * PLATE_PAD.y : 0)];
  const scale = Math.min(1, width / logo.width, height / logo.height);
  return { width: Math.max(1, Math.round(logo.width * scale)), height: Math.max(1, Math.round(logo.height * scale)) };
}

/** `tones` has this many steps, from black to white, each as different to the eye as the next. */
export const TONES = 12;
const RANGE = Math.log(21);
export const toneOf = (light: number) => Math.min(TONES - 1, Math.floor((Math.log((light + 0.05) / 0.05) / RANGE) * TONES));

/** How much of a see-through logo gets lost on this color, in percent. */
function lost(tones: number[], color: string) {
  const at = Math.log((luminance(color) + 0.05) / 0.05) / RANGE;
  return tones.reduce((sum, share, i) => (Math.abs((i + 0.5) / TONES - at) * RANGE < Math.log(2) ? sum + share : sum), 0);
}

/** The plate a logo needs to be seen on this color: white, black or none. */
export function plateOn(tones: number[] | null, color: string): string | null {
  if (!tones) return null;
  const now = lost(tones, color);
  if (now < 20) return null;
  const plate = lost(tones, WHITE) <= lost(tones, BLACK) ? WHITE : BLACK;
  return lost(tones, plate) < now ? plate : null;
}
