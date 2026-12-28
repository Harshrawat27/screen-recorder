import type { Locale } from "@/lib/i18n";

// The pricing page (/pricing, /de/pricing, /fr/pricing, /ja/pricing) in every language.
// Placeholders, filled in by components/pricing-page.tsx: {ind} {team} {business} are prices
// (written the way the language writes money), {upgrade} {toBusiness} {indBusiness} are what moving
// up costs (Individual to Team, Team to Business, Individual to Business), {indMacs} {teamMacs}
// {businessMacs} are numbers of Mac licenses, {email} is the contact address. A cell of true/false is a check or a dash.

type Cell = string | boolean;

export type PricingPageCopy = {
  meta: { title: string; description: string };
  pill: string;
  h1: string;
  intro: string;
  compareTitle: string;
  plans: { free: string; individual: string; team: string; business: string };
  startFree: string;
  buy: string; // {price}
  groups: { group: string; rows: { label: string; cells: [Cell, Cell, Cell, Cell] }[] }[];
  yes: string;
  no: string;
  payTitle: string;
  payBody: string;
  steps: [string, string][];
  panel: { title: string; tag: string; copy: string; macs: string; used: string; macsList: string[]; thisMac: string; active: string };
  whereTitle: string;
  where: { name: string; where: string; soon: boolean }[];
  now: string;
  soon: string;
  othersTitle: string;
  ours: string;
  others: { name: string; price: string; who: string }[];
  othersNote: string;
  othersLink: string;
  savingsTitle: string;
  faqTitle: string;
  faq: [string, string][];
  more: string;
};

/** A price the way each language writes it. */
export const money = (locale: Locale, n: number) => (locale === "de" || locale === "fr" ? `${n} $` : `$${n}`);

const en: PricingPageCopy = {
  meta: {
    title: "Pricing: free forever, or pay once",
    description: "Showthrough is free forever: unlimited screen recordings with no time limit. Pay once for more: {ind} for you, {team} for your whole team, or {business} for all your organizations. No per-seat fee, no subscription.",
  },
  pill: "Pricing",
  h1: "Pay once. Keep it for good.",
  intro: "Free forever to record and share. Pay once for more: {ind} for you, {team} for your whole team, or {business} for all your organizations. Every future update included.",
  compareTitle: "Compare every plan.",
  plans: { free: "Free", individual: "Individual", team: "Team", business: "Business" },
  startFree: "Start free",
  buy: "Buy for {price}",
  groups: [
    {
      group: "The plan",
      rows: [
        { label: "Price", cells: ["$0", "{ind} once", "{team} once", "{business} once"] },
        { label: "How long it lasts", cells: ["Forever", "Forever", "Forever", "Forever"] },
        { label: "Every future update", cells: [true, true, true, true] },
        { label: "People", cells: ["You", "You", "Your whole team", "Everyone, in every organization"] },
      ],
    },
    {
      group: "Recording and sharing",
      rows: [
        { label: "Recordings", cells: ["Unlimited, any length", "Unlimited, any length", "Unlimited, any length", "Unlimited, any length"] },
        { label: "Instant, Studio and Screenshot modes", cells: [true, true, true, true] },
        { label: "Share link the moment you stop", cells: [true, true, true, true] },
        { label: "Download as MP4", cells: [true, true, true, true] },
        { label: "Where videos live", cells: ["Your Cloudflare", "Your Cloudflare", "Your Cloudflare", "Your Cloudflare"] },
      ],
    },
    {
      group: "Paid features",
      rows: [
        { label: "Comments, reactions and views", cells: [false, true, true, true] },
        { label: "Live notifications", cells: [false, true, true, true] },
        { label: "AI captions, titles, summaries and chapters", cells: [false, true, true, true] },
        { label: "Edit, trim and cut videos", cells: [false, true, true, true] },
        { label: "Upload your own videos", cells: [false, true, true, true] },
        { label: "Folders and buttons under videos", cells: [false, true, true, true] },
        { label: "Your own logo and colors on your video pages", cells: [false, true, true, true] },
        { label: "Hide “Recorded with Showthrough”", cells: [false, true, true, true] },
      ],
    },
    {
      group: "Team and Mac",
      rows: [
        { label: "Team members", cells: [false, false, "Unlimited", "Unlimited"] },
        { label: "Shared library", cells: [false, false, true, true] },
        { label: "Choose who can watch: with a password, only your team, or only people you add", cells: [false, false, true, true] },
        { label: "Share links on your own domain", cells: [false, false, true, true] },
        { label: "Mac licenses for the Mac app", cells: [false, "{indMacs}", "{teamMacs}", "{businessMacs}"] },
      ],
    },
    {
      group: "Organizations",
      rows: [
        { label: "Unlimited organizations", cells: [false, false, false, true] },
        { label: "Each with its own logo and colors on its video pages", cells: [false, false, false, true] },
        { label: "Each with its own custom domain for its video pages", cells: [false, false, false, true] },
        { label: "Separate people and library for each", cells: [false, false, false, true] },
      ],
    },
  ],
  yes: "Included",
  no: "Not included",
  payTitle: "Pay once. And it’s yours.",
  payBody: "No account to keep paying for. One payment unlocks the web app and the Mac app.",
  steps: [
    ["Pay once", "Checkout takes a minute. No subscription, nothing to renew."],
    ["Your key arrives by email", "It’s also in your dashboard, under Mac licenses."],
    ["Enter it in the Mac app", "Download the app from showthrough.com/mac, paste the key and that Mac is ready. Moving to a new Mac frees a license."],
  ],
  panel: { title: "Mac licenses", tag: "Team", copy: "Copy", macs: "Macs", used: "{n} of {total} used", macsList: ["MacBook Air", "Studio Mac", "Riya’s MacBook Pro"], thisMac: "This Mac", active: "Active" },
  whereTitle: "Every computer. Every viewer.",
  where: [
    { name: "Chrome extension", where: "Mac, Windows, Linux and ChromeOS", soon: false },
    { name: "Mac app", where: "{indMacs} Macs on Individual, {teamMacs} on Team, {businessMacs} on Business", soon: false },
    { name: "Watching", where: "Any browser or phone, no account", soon: false },
  ],
  now: "Available now",
  soon: "Coming soon",
  othersTitle: "Other recorders. Every month, every person.",
  ours: "Free, or {ind} once, or {team} once for your whole team",
  others: [
    { name: "Loom", price: "$18 per person a month (Business)", who: "Every person, every month" },
    { name: "Cap", price: "$12 per person a month (Pro), or $58 once per person for the desktop app", who: "Every person" },
    { name: "Screen Studio", price: "$29 a month, or $9 a month billed yearly", who: "Every person, every month" },
    { name: "ScreenCharm", price: "$79 once, Mac only", who: "Every person" },
  ],
  othersNote: "From each company’s pricing page, December 2026.",
  othersLink: "See full comparisons",
  savingsTitle: "What your team saves compared to Loom",
  faqTitle: "Questions. Answered.",
  faq: [
    ["Is it really a one-time payment?", "Yes. Pay {ind}, {team} or {business} once and keep it for good, with every future update. There’s no subscription and nothing renews."],
    ["What’s the difference between Individual, Team and Business?", "Individual is for one person, puts your own logo and colors on your video pages, and comes with {indMacs} Mac licenses. Team adds unlimited team members in one shared library, share links on your own domain, a choice of who can watch, and {teamMacs} Mac licenses. Business adds unlimited organizations, each with its own logo, custom domain, people and library, and {businessMacs} Mac licenses."],
    ["Can I move to a bigger plan later?", "Yes, and you pay only the difference, once: {upgrade} from Individual to Team, {toBusiness} from Team to Business, or {indBusiness} from Individual to Business. You also get more Mac licenses: {teamMacs} in all with Team, {businessMacs} in all with Business. Bought on AppSumo? For Business, write to {email}."],
    ["Can I choose who can watch a video?", "Yes, with Team and Business. Set a password, or let in only your team, or only people you add, by email or a whole company. Your team and the people you add sign in first. If you change nothing, anyone with the link can watch, without an account."],
    ["Can I put my own logo on the video page?", "Yes, with every paid plan. Add your logo, choose your own colors, and hide the parts you don’t need, like comments or the transcript. Set it for one video, or for a whole folder. With Business, each organization has its own."],
    ["What is an organization?", "A company, brand or client with its own logo, custom domain, people and library. With Business you can have as many as you like and switch between them."],
    ["What counts as a Mac license?", "One Mac with the Showthrough app activated on it. Deactivate a Mac to move its license to a new one. The Chrome extension doesn’t use licenses: it works on any computer."],
    ["Where do I get the Mac app?", "Download it from showthrough.com/mac and enter your license key. A key comes with every paid plan at no extra cost."],
    ["I bought before Individual and Team existed. What do I have?", "Everything you had, including team members and share links on your own domain. You can also choose who can watch. Moving to Business costs {toBusiness}, or write to us if you bought on AppSumo. Your Mac licenses are in your dashboard, under Mac licenses."],
    ["Do people on my team pay anything?", "No. On Team and Business, everyone you invite records into your shared library at no extra cost."],
    ["Will Cloudflare charge me?", "Not for most people. Cloudflare’s free plan includes 10 GB of storage. Past that, Cloudflare bills your own account about $0.015 per GB a month. We never charge for storage."],
    ["Does the AI cost extra?", "No. Captions, titles, summaries and chapters come with every paid plan. They’re written by Cloudflare’s AI in your own account, and its free amount covers about 2 hours of recordings a day. If you use it up on Cloudflare’s free plan, nothing is billed: it starts again the next day."],
    ["Can I get a refund?", "Yes, within 7 days of buying. Email {email} from the address you bought with."],
  ],
  more: "Something else?",
};

const de: PricingPageCopy = {
  meta: {
    title: "Preise: für immer kostenlos oder einmal zahlen",
    description: "Showthrough ist für immer kostenlos: unbegrenzt viele Bildschirmaufnahmen ohne Zeitlimit. Zahl einmal für mehr: {ind} für dich, {team} für dein ganzes Team oder {business} für alle deine Organisationen. Kein Preis pro Person, kein Abo.",
  },
  pill: "Preise",
  h1: "Einmal zahlen. Für immer behalten.",
  intro: "Aufnehmen und teilen ist für immer kostenlos. Zahl einmal für mehr: {ind} für dich, {team} für dein ganzes Team oder {business} für alle deine Organisationen. Alle künftigen Updates inklusive.",
  compareTitle: "Alle Pläne im Vergleich.",
  plans: { free: "Kostenlos", individual: "Individual", team: "Team", business: "Business" },
  startFree: "Kostenlos starten",
  buy: "Für {price} kaufen",
  groups: [
    {
      group: "Der Plan",
      rows: [
        { label: "Preis", cells: ["0 $", "{ind} einmalig", "{team} einmalig", "{business} einmalig"] },
        { label: "Wie lange er gilt", cells: ["Für immer", "Für immer", "Für immer", "Für immer"] },
        { label: "Alle künftigen Updates", cells: [true, true, true, true] },
        { label: "Personen", cells: ["Du", "Du", "Dein ganzes Team", "Alle, in jeder Organisation"] },
      ],
    },
    {
      group: "Aufnehmen und teilen",
      rows: [
        { label: "Aufnahmen", cells: ["Unbegrenzt, jede Länge", "Unbegrenzt, jede Länge", "Unbegrenzt, jede Länge", "Unbegrenzt, jede Länge"] },
        { label: "Instant-, Studio- und Screenshot-Modus", cells: [true, true, true, true] },
        { label: "Link zum Teilen, sobald du stoppst", cells: [true, true, true, true] },
        { label: "Als MP4 herunterladen", cells: [true, true, true, true] },
        { label: "Wo die Videos liegen", cells: ["Dein Cloudflare", "Dein Cloudflare", "Dein Cloudflare", "Dein Cloudflare"] },
      ],
    },
    {
      group: "Bezahlte Funktionen",
      rows: [
        { label: "Kommentare, Reaktionen und Aufrufe", cells: [false, true, true, true] },
        { label: "Live-Benachrichtigungen", cells: [false, true, true, true] },
        { label: "KI-Untertitel, Titel, Zusammenfassungen und Kapitel", cells: [false, true, true, true] },
        { label: "Videos bearbeiten, kürzen und schneiden", cells: [false, true, true, true] },
        { label: "Eigene Videos hochladen", cells: [false, true, true, true] },
        { label: "Ordner und Buttons unter Videos", cells: [false, true, true, true] },
        { label: "Dein eigenes Logo und deine Farben auf deinen Videoseiten", cells: [false, true, true, true] },
        { label: "„Recorded with Showthrough“ ausblenden", cells: [false, true, true, true] },
      ],
    },
    {
      group: "Team und Mac",
      rows: [
        { label: "Teammitglieder", cells: [false, false, "Unbegrenzt", "Unbegrenzt"] },
        { label: "Gemeinsame Bibliothek", cells: [false, false, true, true] },
        { label: "Bestimmen, wer zuschauen kann: mit Passwort, nur dein Team oder nur Personen, die du hinzufügst", cells: [false, false, true, true] },
        { label: "Teilen-Links auf deiner eigenen Domain", cells: [false, false, true, true] },
        { label: "Mac-Lizenzen für die Mac-App", cells: [false, "{indMacs}", "{teamMacs}", "{businessMacs}"] },
      ],
    },
    {
      group: "Organisationen",
      rows: [
        { label: "Unbegrenzt viele Organisationen", cells: [false, false, false, true] },
        { label: "Jede mit eigenem Logo und eigenen Farben auf ihren Videoseiten", cells: [false, false, false, true] },
        { label: "Jede mit eigener Domain für ihre Videoseiten", cells: [false, false, false, true] },
        { label: "Eigene Mitglieder und eine eigene Bibliothek für jede", cells: [false, false, false, true] },
      ],
    },
  ],
  yes: "Inklusive",
  no: "Nicht inklusive",
  payTitle: "Einmal zahlen. Und es gehört dir.",
  payBody: "Kein Konto, für das du weiter zahlst. Eine Zahlung schaltet die Web-App und die Mac-App frei.",
  steps: [
    ["Einmal zahlen", "Der Kauf dauert eine Minute. Kein Abo, nichts zu verlängern."],
    ["Dein Schlüssel kommt per E-Mail", "Er steht auch in deinem Dashboard unter Mac-Lizenzen."],
    ["In der Mac-App eingeben", "Lade die App auf showthrough.com/mac herunter, füge den Schlüssel ein und der Mac ist bereit. Ein Wechsel auf einen neuen Mac gibt eine Lizenz frei."],
  ],
  panel: { title: "Mac-Lizenzen", tag: "Team", copy: "Kopieren", macs: "Macs", used: "{n} von {total} genutzt", macsList: ["MacBook Air", "Studio-Mac", "Riyas MacBook Pro"], thisMac: "Dieser Mac", active: "Aktiv" },
  whereTitle: "Jeder Computer. Alle Zuschauer.",
  where: [
    { name: "Chrome-Erweiterung", where: "Mac, Windows, Linux und ChromeOS", soon: false },
    { name: "Mac-App", where: "{indMacs} Macs mit Individual, {teamMacs} mit Team, {businessMacs} mit Business", soon: false },
    { name: "Ansehen", where: "Jeder Browser oder jedes Handy, ohne Konto", soon: false },
  ],
  now: "Jetzt verfügbar",
  soon: "Demnächst",
  othersTitle: "Andere Recorder. Jeden Monat, für jede Person.",
  ours: "Kostenlos, {ind} einmalig oder {team} einmalig für dein ganzes Team",
  others: [
    { name: "Loom", price: "18 $ pro Person im Monat (Business)", who: "Jede Person, jeden Monat" },
    { name: "Cap", price: "12 $ pro Person im Monat (Pro) oder einmalig 58 $ pro Person für die Desktop-App", who: "Jede Person" },
    { name: "Screen Studio", price: "29 $ im Monat oder 9 $ im Monat bei jährlicher Zahlung", who: "Jede Person, jeden Monat" },
    { name: "ScreenCharm", price: "79 $ einmalig, nur Mac", who: "Jede Person" },
  ],
  othersNote: "Von der Preisseite des jeweiligen Anbieters, Dezember 2026.",
  othersLink: "Alle Vergleiche ansehen",
  savingsTitle: "So viel spart dein Team im Vergleich zu Loom",
  faqTitle: "Fragen. Beantwortet.",
  faq: [
    ["Ist es wirklich eine einmalige Zahlung?", "Ja. Zahl einmal {ind}, {team} oder {business} und behalte es für immer, mit allen künftigen Updates. Es gibt kein Abo und nichts verlängert sich."],
    ["Was ist der Unterschied zwischen Individual, Team und Business?", "Individual ist für eine Person, zeigt dein eigenes Logo und deine Farben auf deinen Videoseiten und enthält {indMacs} Mac-Lizenzen. Team fügt unbegrenzt viele Teammitglieder in einer gemeinsamen Bibliothek und Teilen-Links auf deiner eigenen Domain hinzu, du bestimmst, wer zuschauen kann, und es enthält {teamMacs} Mac-Lizenzen. Business fügt unbegrenzt viele Organisationen hinzu, jede mit eigenem Logo, eigener Domain, eigenen Mitgliedern und eigener Bibliothek, und enthält {businessMacs} Mac-Lizenzen."],
    ["Kann ich später in einen größeren Plan wechseln?", "Ja, und du zahlst nur einmal die Differenz: {upgrade} von Individual zu Team, {toBusiness} von Team zu Business oder {indBusiness} von Individual zu Business. Du bekommst auch mehr Mac-Lizenzen: insgesamt {teamMacs} mit Team, insgesamt {businessMacs} mit Business. Über AppSumo gekauft? Schreib für Business an {email}."],
    ["Kann ich bestimmen, wer ein Video ansehen kann?", "Ja, mit Team und Business. Leg ein Passwort fest oder lass nur dein Team zuschauen oder nur Personen, die du hinzufügst, per E-Mail oder gleich eine ganze Firma. Dein Team und die Personen, die du hinzufügst, melden sich zuerst an. Wenn du nichts änderst, kann jeder mit dem Link zuschauen, ohne Konto."],
    ["Kann ich mein eigenes Logo auf der Videoseite zeigen?", "Ja, mit jedem bezahlten Plan. Füge dein Logo hinzu, wähle deine eigenen Farben und blende aus, was du nicht brauchst, zum Beispiel Kommentare oder das Transkript. Das geht für ein einzelnes Video oder für einen ganzen Ordner. Mit Business hat jede Organisation ihr eigenes Logo und ihre eigenen Farben."],
    ["Was ist eine Organisation?", "Eine Firma, eine Marke oder ein Kunde mit eigenem Logo, eigener Domain, eigenen Mitgliedern und eigener Bibliothek. Mit Business kannst du beliebig viele haben und zwischen ihnen wechseln."],
    ["Was zählt als Mac-Lizenz?", "Ein Mac, auf dem die Showthrough-App aktiviert ist. Deaktiviere einen Mac, um seine Lizenz auf einen neuen zu übertragen. Die Chrome-Erweiterung braucht keine Lizenz: Sie läuft auf jedem Computer."],
    ["Wo bekomme ich die Mac-App?", "Lade sie auf showthrough.com/mac herunter und gib deinen Lizenzschlüssel ein. Ein Schlüssel ist in jedem bezahlten Plan ohne Aufpreis enthalten."],
    ["Ich habe gekauft, bevor es Individual und Team gab. Was habe ich?", "Alles, was du hattest, auch Teammitglieder und Teilen-Links auf deiner eigenen Domain. Du kannst auch bestimmen, wer zuschauen kann. Der Wechsel zu Business kostet {toBusiness}. Hast du über AppSumo gekauft, schreib uns. Deine Mac-Lizenzen findest du im Dashboard unter Mac-Lizenzen."],
    ["Zahlen die Personen in meinem Team etwas?", "Nein. Mit Team und Business nehmen alle, die du einlädst, ohne Aufpreis in deine gemeinsame Bibliothek auf."],
    ["Berechnet mir Cloudflare etwas?", "Für die meisten nicht. Der kostenlose Plan von Cloudflare enthält 10 GB Speicher. Darüber hinaus berechnet Cloudflare deinem eigenen Konto etwa 0,015 $ pro GB im Monat. Wir berechnen nie etwas für Speicher."],
    ["Kostet die KI extra?", "Nein. Untertitel, Titel, Zusammenfassungen und Kapitel gehören zu jedem bezahlten Plan. Die KI von Cloudflare schreibt sie in deinem eigenen Konto, und das kostenlose Kontingent reicht für etwa 2 Stunden Aufnahmen am Tag. Ist es im kostenlosen Plan von Cloudflare aufgebraucht, wird nichts berechnet: Am nächsten Tag geht es weiter."],
    ["Kann ich mein Geld zurückbekommen?", "Ja, innerhalb von 7 Tagen nach dem Kauf. Schreib an {email} von der Adresse, mit der du gekauft hast."],
  ],
  more: "Noch etwas?",
};

const fr: PricingPageCopy = {
  meta: {
    title: "Tarifs : gratuit pour toujours, ou un seul paiement",
    description: "Showthrough est gratuit pour toujours : enregistrements d’écran illimités, sans limite de durée. Payez une fois pour plus : {ind} pour vous, {team} pour toute votre équipe ou {business} pour toutes vos organisations. Pas de prix par personne, pas d’abonnement.",
  },
  pill: "Tarifs",
  h1: "Payez une fois. Gardez-le pour de bon.",
  intro: "Enregistrer et partager reste gratuit pour toujours. Payez une fois pour plus : {ind} pour vous, {team} pour toute votre équipe ou {business} pour toutes vos organisations. Toutes les mises à jour futures incluses.",
  compareTitle: "Comparez les formules.",
  plans: { free: "Gratuit", individual: "Individual", team: "Team", business: "Business" },
  startFree: "Commencer gratuitement",
  buy: "Acheter pour {price}",
  groups: [
    {
      group: "La formule",
      rows: [
        { label: "Prix", cells: ["0 $", "{ind} une fois", "{team} une fois", "{business} une fois"] },
        { label: "Durée", cells: ["Pour toujours", "Pour toujours", "Pour toujours", "Pour toujours"] },
        { label: "Toutes les mises à jour futures", cells: [true, true, true, true] },
        { label: "Personnes", cells: ["Vous", "Vous", "Toute votre équipe", "Tout le monde, dans chaque organisation"] },
      ],
    },
    {
      group: "Enregistrer et partager",
      rows: [
        { label: "Enregistrements", cells: ["Illimités, toute durée", "Illimités, toute durée", "Illimités, toute durée", "Illimités, toute durée"] },
        { label: "Modes Instant, Studio et Capture", cells: [true, true, true, true] },
        { label: "Lien de partage dès l’arrêt", cells: [true, true, true, true] },
        { label: "Téléchargement en MP4", cells: [true, true, true, true] },
        { label: "Où sont les vidéos", cells: ["Votre Cloudflare", "Votre Cloudflare", "Votre Cloudflare", "Votre Cloudflare"] },
      ],
    },
    {
      group: "Fonctionnalités payantes",
      rows: [
        { label: "Commentaires, réactions et vues", cells: [false, true, true, true] },
        { label: "Notifications en direct", cells: [false, true, true, true] },
        { label: "Sous-titres, titres, résumés et chapitres par IA", cells: [false, true, true, true] },
        { label: "Montage : couper et raccourcir", cells: [false, true, true, true] },
        { label: "Importer vos vidéos", cells: [false, true, true, true] },
        { label: "Dossiers et boutons sous les vidéos", cells: [false, true, true, true] },
        { label: "Votre logo et vos couleurs sur vos pages vidéo", cells: [false, true, true, true] },
        { label: "Masquer « Recorded with Showthrough »", cells: [false, true, true, true] },
      ],
    },
    {
      group: "Équipe et Mac",
      rows: [
        { label: "Membres d’équipe", cells: [false, false, "Illimités", "Illimités"] },
        { label: "Bibliothèque partagée", cells: [false, false, true, true] },
        { label: "Choisir qui peut regarder : avec un mot de passe, seulement votre équipe, ou seulement les personnes que vous ajoutez", cells: [false, false, true, true] },
        { label: "Liens de partage sur votre propre domaine", cells: [false, false, true, true] },
        { label: "Licences Mac pour l’app Mac", cells: [false, "{indMacs}", "{teamMacs}", "{businessMacs}"] },
      ],
    },
    {
      group: "Organisations",
      rows: [
        { label: "Organisations illimitées", cells: [false, false, false, true] },
        { label: "Chacune avec son logo et ses couleurs sur ses pages vidéo", cells: [false, false, false, true] },
        { label: "Chacune avec son propre domaine pour ses pages vidéo", cells: [false, false, false, true] },
        { label: "Des membres et une bibliothèque propres à chacune", cells: [false, false, false, true] },
      ],
    },
  ],
  yes: "Inclus",
  no: "Non inclus",
  payTitle: "Payez une fois. Et c’est à vous.",
  payBody: "Pas de compte à payer chaque mois. Un seul paiement débloque l’app web et l’app Mac.",
  steps: [
    ["Payez une fois", "Le paiement prend une minute. Pas d’abonnement, rien à renouveler."],
    ["Votre clé arrive par e-mail", "Elle est aussi dans votre tableau de bord, sous Licences Mac."],
    ["Saisissez-la dans l’app Mac", "Téléchargez l’app sur showthrough.com/mac, collez la clé et ce Mac est prêt. Passer à un nouveau Mac libère une licence."],
  ],
  panel: { title: "Licences Mac", tag: "Team", copy: "Copier", macs: "Mac", used: "{n} sur {total} utilisés", macsList: ["MacBook Air", "Mac du studio", "MacBook Pro de Riya"], thisMac: "Ce Mac", active: "Actif" },
  whereTitle: "Chaque ordinateur. Chaque spectateur.",
  where: [
    { name: "Extension Chrome", where: "Mac, Windows, Linux et ChromeOS", soon: false },
    { name: "App Mac", where: "{indMacs} Mac avec Individual, {teamMacs} avec Team, {businessMacs} avec Business", soon: false },
    { name: "Visionnage", where: "N’importe quel navigateur ou téléphone, sans compte", soon: false },
  ],
  now: "Disponible",
  soon: "Bientôt",
  othersTitle: "Les autres. Chaque mois, chaque personne.",
  ours: "Gratuit, ou {ind} une fois, ou {team} une fois pour toute votre équipe",
  others: [
    { name: "Loom", price: "18 $ par personne et par mois (Business)", who: "Chaque personne, chaque mois" },
    { name: "Cap", price: "12 $ par personne et par mois (Pro), ou 58 $ une fois par personne pour l’app de bureau", who: "Chaque personne" },
    { name: "Screen Studio", price: "29 $ par mois, ou 9 $ par mois facturé à l’année", who: "Chaque personne, chaque mois" },
    { name: "ScreenCharm", price: "79 $ une fois, Mac uniquement", who: "Chaque personne" },
  ],
  othersNote: "D’après la page tarifs de chaque entreprise, décembre 2026.",
  othersLink: "Voir toutes les comparaisons",
  savingsTitle: "Ce que votre équipe économise par rapport à Loom",
  faqTitle: "Vos questions. Nos réponses.",
  faq: [
    ["Est-ce vraiment un paiement unique ?", "Oui. Payez {ind}, {team} ou {business} une fois et gardez-le pour de bon, avec toutes les mises à jour futures. Pas d’abonnement, rien ne se renouvelle."],
    ["Quelle différence entre Individual, Team et Business ?", "Individual est pour une personne, met votre logo et vos couleurs sur vos pages vidéo et inclut {indMacs} licences Mac. Team ajoute des membres d’équipe illimités dans une bibliothèque partagée, des liens de partage sur votre propre domaine et le choix de qui peut regarder, et inclut {teamMacs} licences Mac. Business ajoute des organisations illimitées, chacune avec son logo, son domaine, ses membres et sa bibliothèque, et inclut {businessMacs} licences Mac."],
    ["Puis-je passer à une formule supérieure plus tard ?", "Oui, et vous ne payez que la différence, une seule fois : {upgrade} d’Individual à Team, {toBusiness} de Team à Business ou {indBusiness} d’Individual à Business. Vous recevez aussi plus de licences Mac : {teamMacs} en tout avec Team, {businessMacs} en tout avec Business. Acheté sur AppSumo ? Pour Business, écrivez à {email}."],
    ["Puis-je choisir qui peut regarder une vidéo ?", "Oui, avec Team et Business. Ajoutez un mot de passe, ou n’autorisez que votre équipe, ou seulement les personnes que vous ajoutez, par e-mail ou toute une entreprise. Votre équipe et les personnes ajoutées se connectent d’abord. Si vous ne changez rien, toute personne qui a le lien peut regarder, sans compte."],
    ["Puis-je mettre mon logo sur la page vidéo ?", "Oui, avec chaque formule payante. Ajoutez votre logo, choisissez vos couleurs et masquez ce dont vous n’avez pas besoin, comme les commentaires ou la transcription. Réglez-le pour une vidéo ou pour tout un dossier. Avec Business, chaque organisation a son logo et ses couleurs."],
    ["Qu’est-ce qu’une organisation ?", "Une entreprise, une marque ou un client avec son logo, son domaine, ses membres et sa bibliothèque. Avec Business, vous pouvez en avoir autant que vous voulez et passer de l’une à l’autre."],
    ["Qu’est-ce qu’une licence Mac ?", "Un Mac sur lequel l’app Showthrough est activée. Désactivez un Mac pour transférer sa licence sur un nouveau. L’extension Chrome n’utilise pas de licence : elle fonctionne sur tout ordinateur."],
    ["Où télécharger l’app Mac ?", "Sur showthrough.com/mac, puis saisissez votre clé de licence. Une clé est incluse dans chaque formule payante sans supplément."],
    ["J’ai acheté avant Individual et Team. Qu’est-ce que j’ai ?", "Tout ce que vous aviez, y compris les membres d’équipe et les liens de partage sur votre propre domaine. Vous pouvez aussi choisir qui peut regarder. Passer à Business coûte {toBusiness}. Si vous avez acheté sur AppSumo, écrivez-nous. Vos licences Mac sont dans votre tableau de bord, sous Licences Mac."],
    ["Les membres de mon équipe paient-ils quelque chose ?", "Non. Avec Team et Business, chaque personne invitée enregistre dans votre bibliothèque partagée sans frais supplémentaires."],
    ["Cloudflare va-t-il me facturer ?", "Pas pour la plupart des gens. L’offre gratuite de Cloudflare inclut 10 Go de stockage. Au-delà, Cloudflare facture votre propre compte environ 0,015 $ par Go et par mois. Nous ne facturons jamais le stockage."],
    ["L’IA coûte-t-elle plus cher ?", "Non. Les sous-titres, titres, résumés et chapitres sont inclus dans chaque offre payante. L’IA de Cloudflare les écrit dans votre propre compte, et sa part gratuite couvre environ 2 heures d’enregistrement par jour. Si elle est épuisée avec l’offre gratuite de Cloudflare, rien n’est facturé : tout reprend le lendemain."],
    ["Puis-je être remboursé ?", "Oui, dans les 7 jours suivant l’achat. Écrivez à {email} depuis l’adresse utilisée pour l’achat."],
  ],
  more: "Autre chose ?",
};

const ja: PricingPageCopy = {
  meta: {
    title: "料金：ずっと無料、または一回払い",
    description: "Showthroughはずっと無料。画面録画は無制限で、時間制限もありません。もっと使うなら一回払い：個人なら{ind}、チーム全員なら{team}、すべての組織なら{business}。人数課金もサブスクもありません。",
  },
  pill: "料金",
  h1: "一回払いで、ずっと使える。",
  intro: "録画と共有はずっと無料。もっと使うなら一回払い：個人なら{ind}、チーム全員なら{team}、すべての組織なら{business}。今後のアップデートもすべて込みです。",
  compareTitle: "すべてのプランを比較",
  plans: { free: "無料", individual: "Individual", team: "Team", business: "Business" },
  startFree: "無料で始める",
  buy: "{price}で購入",
  groups: [
    {
      group: "プラン",
      rows: [
        { label: "価格", cells: ["$0", "{ind}（一回払い）", "{team}（一回払い）", "{business}（一回払い）"] },
        { label: "利用期間", cells: ["ずっと", "ずっと", "ずっと", "ずっと"] },
        { label: "今後のアップデートすべて", cells: [true, true, true, true] },
        { label: "利用人数", cells: ["あなた", "あなた", "チーム全員", "すべての組織の全員"] },
      ],
    },
    {
      group: "録画と共有",
      rows: [
        { label: "録画", cells: ["無制限、長さ自由", "無制限、長さ自由", "無制限、長さ自由", "無制限、長さ自由"] },
        { label: "Instant・Studio・Screenshotモード", cells: [true, true, true, true] },
        { label: "止めた瞬間に共有リンク", cells: [true, true, true, true] },
        { label: "MP4でダウンロード", cells: [true, true, true, true] },
        { label: "動画の保存先", cells: ["あなたのCloudflare", "あなたのCloudflare", "あなたのCloudflare", "あなたのCloudflare"] },
      ],
    },
    {
      group: "有料機能",
      rows: [
        { label: "コメント、リアクション、再生数", cells: [false, true, true, true] },
        { label: "リアルタイム通知", cells: [false, true, true, true] },
        { label: "AIによる字幕、タイトル、要約、チャプター", cells: [false, true, true, true] },
        { label: "動画の編集・トリミング・カット", cells: [false, true, true, true] },
        { label: "手持ちの動画をアップロード", cells: [false, true, true, true] },
        { label: "フォルダと動画下のボタン", cells: [false, true, true, true] },
        { label: "動画ページに自分のロゴとカラー", cells: [false, true, true, true] },
        { label: "「Recorded with Showthrough」を非表示", cells: [false, true, true, true] },
      ],
    },
    {
      group: "チームとMac",
      rows: [
        { label: "チームメンバー", cells: [false, false, "無制限", "無制限"] },
        { label: "共有ライブラリ", cells: [false, false, true, true] },
        { label: "見られる人を選ぶ：パスワード付き、チームだけ、追加した人だけ", cells: [false, false, true, true] },
        { label: "独自ドメインの共有リンク", cells: [false, false, true, true] },
        { label: "Macアプリのライセンス", cells: [false, "{indMacs}", "{teamMacs}", "{businessMacs}"] },
      ],
    },
    {
      group: "組織",
      rows: [
        { label: "組織は無制限", cells: [false, false, false, true] },
        { label: "組織ごとに別のロゴとカラー", cells: [false, false, false, true] },
        { label: "組織ごとに別の独自ドメイン", cells: [false, false, false, true] },
        { label: "メンバーとライブラリも組織ごと", cells: [false, false, false, true] },
      ],
    },
  ],
  yes: "あり",
  no: "なし",
  payTitle: "一回払えば、あなたのもの。",
  payBody: "払い続けるアカウントはありません。一回の支払いで、WebアプリもMacアプリも使えます。",
  steps: [
    ["一回払う", "購入は1分。サブスクも更新もありません。"],
    ["キーがメールで届く", "ダッシュボードの「Macライセンス」にも表示されます。"],
    ["Macアプリに入力", "showthrough.com/macからアプリをダウンロードし、キーを貼り付ければそのMacで使えます。新しいMacに移ればライセンスが1つ空きます。"],
  ],
  panel: { title: "Macライセンス", tag: "Team", copy: "コピー", macs: "Mac", used: "{total}台中{n}台使用", macsList: ["MacBook Air", "スタジオのMac", "RiyaのMacBook Pro"], thisMac: "このMac", active: "使用中" },
  whereTitle: "どのパソコンでも。誰でも見られる。",
  where: [
    { name: "Chrome拡張機能", where: "Mac、Windows、Linux、ChromeOS", soon: false },
    { name: "Macアプリ", where: "IndividualはMac {indMacs}台、Teamは{teamMacs}台、Businessは{businessMacs}台", soon: false },
    { name: "視聴", where: "どのブラウザやスマホでも、アカウント不要", soon: false },
  ],
  now: "公開中",
  soon: "近日公開",
  othersTitle: "他のツールは、毎月、1人ごと。",
  ours: "無料、または{ind}の一回払い、チーム全員なら{team}の一回払い",
  others: [
    { name: "Loom", price: "1人あたり月18ドル（Business）", who: "1人ごと、毎月" },
    { name: "Cap", price: "1人あたり月12ドル（Pro）、またはデスクトップアプリが1人58ドルの一回払い", who: "1人ごと" },
    { name: "Screen Studio", price: "月29ドル、年払いなら月9ドル", who: "1人ごと、毎月" },
    { name: "ScreenCharm", price: "79ドルの一回払い、Macのみ", who: "1人ごと" },
  ],
  othersNote: "2026年12月時点の各社料金ページより。",
  othersLink: "すべての比較を見る",
  savingsTitle: "Loomと比べてチームが節約できる金額",
  faqTitle: "よくある質問",
  faq: [
    ["本当に一回払いですか？", "はい。{ind}、{team}、{business}のいずれかを一度払えば、今後のアップデートも含めてずっと使えます。サブスクも自動更新もありません。"],
    ["Individual、Team、Businessの違いは？", "Individualは1人用で、動画ページに自分のロゴとカラーを使え、Macライセンスが{indMacs}台分付きます。Teamは共有ライブラリにメンバーを無制限に招待でき、独自ドメインの共有リンクが使え、動画を見られる人も選べます。Macライセンスは{teamMacs}台分です。Businessは組織を無制限に作れ、ロゴ、独自ドメイン、メンバー、ライブラリを組織ごとに分けられます。Macライセンスは{businessMacs}台分です。"],
    ["あとから上のプランに変更できますか？", "はい。払うのは差額だけで、一回払いです。IndividualからTeamは{upgrade}、TeamからBusinessは{toBusiness}、IndividualからBusinessは{indBusiness}です。Macライセンスも増え、Teamなら合計{teamMacs}台分、Businessなら合計{businessMacs}台分になります。AppSumoで購入した方は、Businessについて{email}までご連絡ください。"],
    ["動画を見られる人を選べますか？", "はい、TeamとBusinessで選べます。パスワードを付ける、チームだけにする、追加した人だけにする（メールアドレスごと、または会社全体）の3つです。チームと追加した人は、ログインしてから見ます。何も変えなければ、リンクを知っている人は誰でもアカウントなしで見られます。"],
    ["動画ページに自分のロゴを表示できますか？", "はい、すべての有料プランでできます。ロゴを追加し、好きな色を選び、コメントや文字起こしなど不要な部分は非表示にできます。動画ごとにも、フォルダ全体にも設定できます。Businessなら、組織ごとに別のロゴと色を使えます。"],
    ["組織とは何ですか？", "会社、ブランド、クライアントなどの単位で、ロゴ、独自ドメイン、メンバー、ライブラリをそれぞれ別に持てます。Businessなら組織をいくつでも作れ、切り替えて使えます。"],
    ["Macライセンスとは？", "Showthroughアプリを有効にしたMac1台のことです。Macを無効にすれば、そのライセンスを新しいMacに移せます。Chrome拡張機能はライセンス不要で、どのパソコンでも使えます。"],
    ["Macアプリはどこで入手できますか？", "showthrough.com/macからダウンロードし、ライセンスキーを入力してください。キーはすべての有料プランに追加料金なしで付きます。"],
    ["IndividualとTeamができる前に購入しました。何が使えますか？", "これまでどおりすべて使えます。チームメンバーと独自ドメインの共有リンクもそのままで、動画を見られる人も選べます。Businessへの変更は{toBusiness}です。AppSumoで購入した方は、ご連絡ください。Macライセンスはダッシュボードの「Macライセンス」にあります。"],
    ["チームのメンバーは支払いが必要ですか？", "いいえ。TeamとBusinessなら、招待した人は追加料金なしで共有ライブラリに録画できます。"],
    ["Cloudflareから請求されますか？", "ほとんどの人は請求されません。Cloudflareの無料プランには10GBのストレージが含まれます。それを超えると、あなたのCloudflareアカウントに1GBあたり月約0.015ドルが請求されます。私たちがストレージ料金を請求することはありません。"],
    ["AIに追加料金はかかりますか？", "いいえ。字幕、タイトル、要約、チャプターはすべての有料プランに含まれます。CloudflareのAIがあなた自身のアカウント内で作成し、無料枠で1日およそ2時間分の録画に使えます。Cloudflareの無料プランで枠を使い切っても請求はなく、翌日からまた使えます。"],
    ["返金してもらえますか？", "はい、購入から7日以内なら可能です。購入時のメールアドレスから{email}までご連絡ください。"],
  ],
  more: "その他のご質問は",
};

const copies: Record<Locale, PricingPageCopy> = { en, de, fr, ja };
export const pricingPageCopy = (locale: Locale = "en") => copies[locale] ?? en;
