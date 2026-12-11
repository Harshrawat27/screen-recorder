import type { Locale } from "@/lib/i18n";

// The newer home page sections in every language: the three modes (tabs, sections, timelines and
// features), the comparison table, the founder note and the Mac app section.
//
// Founder note markup: **bold**, and {avatar}, {loom} and {showthrough} for the photo and logos.
// Feature lists follow the order of MODES in components/hero-modes.tsx (icons live there).

type Cell = string | boolean;
export type ModeId = "instant" | "studio" | "screenshot";

export type LandingCopy = {
  modes: Record<ModeId, { tag: string; suffix: string; title: string; body: string; features: [string, string][] }>;
  chapters: Record<string, string>;
  compare: { title: string; body: string; rows: { label: string; cells: Cell[] }[]; note: string; yes: string; no: string };
  founder: { title: string; paras: string[]; listIntro: string; principles: [string, string][]; email: string; role: string };
  mac: {
    title: string;
    body: string;
    features: [string, string][];
    button: string;
    note: string; // {ind} {price} {team}
    soon: string;
    available: string;
    live: string;
    units: { d: string; h: string; m: string; s: string };
    timer: string;
  };
};

const en: LandingCopy = {
  modes: {
    instant: {
      tag: "Instant mode",
      suffix: " mode",
      title: "The standup you can skip.",
      body: "Record in one click. Stop, and the link is already on your clipboard.",
      features: [
        ["One click to record.", "Screen, camera, mic and tab audio, straight from Chrome."],
        ["Link ready when you stop.", "It uploads while you talk and lands on your clipboard."],
        ["Comments and reactions.", "Feedback lands on the exact second it is about, and you see the views."],
        ["Quick edits.", "Trim, cut, mute and blur right in the browser."],
        ["Stored in your Cloudflare.", "Your videos never sit on our servers."],
        ["Live notifications.", "Know the moment someone watches, comments or reacts."],
        ["Anyone can watch.", "Viewers open the link in any browser or phone, no account."],
        ["Your whole team.", "One shared library everyone records into, no per-seat pricing."],
        ["Choose who sees it.", "Share a video with the whole team or only the people you pick."],
        ["Folders.", "Keep clients and projects apart."],
        ["Buttons under videos.", "Book a call, open a doc or try your product."],
        ["Upload your own videos.", "Add MP4s you already have and share them like recordings."],
        ["Your photo instead of the camera.", "Camera off? Your face still shows in the corner."],
        ["Download as MP4.", "Keep a copy of any recording on your computer."],
      ],
    },
    studio: {
      tag: "Studio mode",
      suffix: " mode",
      title: "The demo that sells.",
      body: "Zooms, a smooth cursor and a background, added for you. Polish it, then export.",
      features: [
        ["Zooms on your clicks.", "The picture follows what you do, added for you."],
        ["Smooth cursor.", "Shaky mouse moves come out calm and easy to follow."],
        ["Backgrounds.", "Gradients, colors, wallpapers or your own image."],
        ["Camera layouts.", "Corner, large, side by side or full frame, switching mid-video."],
        ["Aspect ratio.", "Wide, vertical, square or portrait for every platform."],
        ["Export or share.", "Download an MP4 or save it to your Cloudflare as a link."],
        ["Text on the video.", "Titles, captions and callouts, placed where you want them."],
        ["Blur private details.", "Blur or pixelate emails, names and keys, for as long as they show."],
        ["Trim and cut.", "Drop the start, the end and the mistakes in between."],
        ["Speed up the slow parts.", "Play any part at 2× up to 16×, like waiting for a page to load."],
        ["Crop.", "Keep only the part of the screen that matters."],
        ["Click rings.", "Every click shows, so viewers never lose the cursor."],
        ["Camera shapes.", "Circle, rounded or square, with a border and shadow."],
        ["Works without Cloudflare.", "Recordings stay in your browser until you export them."],
      ],
    },
    screenshot: {
      tag: "Screenshot mode",
      suffix: "",
      title: "The Slack essay you don't have to write.",
      body: "Grab any part of the page, mark it up and share a link.",
      features: [
        ["Any area or the full page.", "Drag over a part, or capture the whole page top to bottom."],
        ["Mark it up.", "Arrows, boxes, pen, highlight and text."],
        ["Blur private details.", "Hide emails, names and numbers before you share."],
        ["Copy in one key.", "Press ⌘C and paste it anywhere."],
        ["Share a link.", "Saved to your Cloudflare, opens in any browser."],
        ["Next to your videos.", "Every screenshot sits in your library with your recordings."],
      ],
    },
  },
  chapters: {
    record: "Record",
    stop: "Stop & copy",
    share: "Paste & share",
    background: "Background",
    zoom: "Auto zoom",
    text: "Add text",
    cursor: "Smooth cursor",
    camera: "Camera switch",
    blur: "Blur",
    nocam: "No camera",
  },
  compare: {
    title: "How Showthrough compares.",
    body: "The tools people usually weigh it against, side by side.",
    rows: [
      { label: "Price", cells: ["Free, or pay once", "$18 per person, every month", "$12 per person a month (Pro)", "$29 a month, or $9 a month yearly", "$79 once"] },
      { label: "Free plan", cells: ["No video or time limit", "25 videos, 5 minutes each", "25 links a month, 5 minutes each", false, "Free to try"] },
      { label: "Your whole team, one price", cells: [true, false, false, false, false] },
      { label: "Where videos live", cells: ["Your own Cloudflare", "Loom’s servers", "Cap’s cloud, or your own S3", "Your Mac; links on their servers", "Your Mac; links on their servers"] },
      { label: "Share link the moment you stop", cells: [true, true, true, true, true] },
      { label: "Auto zoom, backgrounds, smooth cursor", cells: [true, false, true, true, true] },
      { label: "Works on", cells: ["Chrome on any computer, Mac app soon", "Chrome, Mac, Windows, phones", "Mac, Windows, Linux", "Mac only", "Mac only"] },
    ],
    note: "Prices from each company’s own pricing page, December 2026. Loom’s is the monthly price for its Business plan.",
    yes: "Yes",
    no: "No",
  },
  founder: {
    title: "Why I built Showthrough",
    paras: [
      "Hi, I’m {avatar} **Harsh**. I build products on the internet.",
      "Before that, I was a freelance designer and developer, and {loom} was the tool I used most. Almost every client update was a video, and it saved me a lot of time.",
      "On the free plan, the **5-minute limit** meant recording two or three videos to explain one thing. So I paid. Then two or three people started working with me, and because Loom charges **per person, every month**, the bill kept growing.",
    ],
    listIntro: "So I built {showthrough} with three things in mind:",
    principles: [
      ["Pay once.", "One price, even for your whole team. No seats, no monthly bill."],
      ["Your videos stay yours.", "They live in your own Cloudflare account, not on my servers. Even if you stop using Showthrough, they stay."],
      ["Free with no limits that get in your way.", "No video limit and no time limit, so one explanation is one video."],
    ],
    email: "Oh, and I read every email myself:",
    role: "Founder of Showthrough",
  },
  mac: {
    title: "Showthrough for Mac.",
    body: "Record any app, not just Chrome. Your camera and controls float above everything, and the link is ready the moment you stop.",
    features: [
      ["Any app, any window", "Record the whole screen, one window or just an area."],
      ["Share or keep it local", "Upload to your Cloudflare as you talk, or save an MP4 on your Mac."],
      ["One shortcut", "Start, stop and share without leaving what you’re doing."],
    ],
    button: "See pricing",
    note: "Every paid plan comes with Mac licenses: {ind} with Individual (${price}), {team} with Team.",
    soon: "Coming soon",
    available: "Available now",
    live: "The Mac app is live",
    units: { d: "days", h: "hours", m: "minutes", s: "seconds" },
    timer: "Time until the Mac app launches",
  },
};

const de: LandingCopy = {
  modes: {
    instant: {
      tag: "Instant-Modus",
      suffix: "",
      title: "Das Standup, das du dir sparen kannst.",
      body: "Mit einem Klick aufnehmen. Stoppen, und der Link liegt schon in deiner Zwischenablage.",
      features: [
        ["Ein Klick zum Aufnehmen.", "Bildschirm, Kamera, Mikrofon und Tab-Ton, direkt aus Chrome."],
        ["Link bereit, sobald du stoppst.", "Das Video lädt hoch, während du sprichst, und landet in deiner Zwischenablage."],
        ["Kommentare und Reaktionen.", "Feedback landet genau auf der Sekunde, um die es geht, und du siehst die Aufrufe."],
        ["Schnelle Bearbeitung.", "Kürzen, schneiden, stummschalten und unkenntlich machen, direkt im Browser."],
        ["In deinem Cloudflare gespeichert.", "Deine Videos liegen nie auf unseren Servern."],
        ["Live-Benachrichtigungen.", "Erfahre sofort, wenn jemand zuschaut, kommentiert oder reagiert."],
        ["Jeder kann zuschauen.", "Zuschauer öffnen den Link in jedem Browser oder auf dem Handy, ohne Konto."],
        ["Dein ganzes Team.", "Eine gemeinsame Bibliothek, in die alle aufnehmen, ohne Preis pro Person."],
        ["Wähle, wer es sieht.", "Teile ein Video mit dem ganzen Team oder nur mit ausgewählten Personen."],
        ["Ordner.", "Halte Kunden und Projekte getrennt."],
        ["Buttons unter Videos.", "Termin buchen, Dokument öffnen oder dein Produkt testen."],
        ["Eigene Videos hochladen.", "Füge vorhandene MP4s hinzu und teile sie wie Aufnahmen."],
        ["Dein Foto statt der Kamera.", "Kamera aus? Dein Gesicht erscheint trotzdem in der Ecke."],
        ["Als MP4 herunterladen.", "Behalte eine Kopie jeder Aufnahme auf deinem Computer."],
      ],
    },
    studio: {
      tag: "Studio-Modus",
      suffix: "",
      title: "Die Demo, die verkauft.",
      body: "Zooms, ein ruhiger Cursor und ein Hintergrund, automatisch hinzugefügt. Feinschliff, dann exportieren.",
      features: [
        ["Zooms auf deine Klicks.", "Das Bild folgt automatisch dem, was du tust."],
        ["Ruhiger Cursor.", "Zittrige Mausbewegungen werden ruhig und leicht zu verfolgen."],
        ["Hintergründe.", "Verläufe, Farben, Hintergrundbilder oder dein eigenes Bild."],
        ["Kamera-Layouts.", "Ecke, groß, nebeneinander oder Vollbild, auch mitten im Video."],
        ["Seitenverhältnis.", "Breit, vertikal, quadratisch oder Hochformat für jede Plattform."],
        ["Exportieren oder teilen.", "Lade eine MP4 herunter oder speichere sie als Link in deinem Cloudflare."],
        ["Text im Video.", "Titel, Untertitel und Hinweise, genau da, wo du sie willst."],
        ["Private Details verbergen.", "E-Mails, Namen und Schlüssel verwischen oder verpixeln, solange sie zu sehen sind."],
        ["Kürzen und schneiden.", "Anfang, Ende und die Fehler dazwischen entfernen."],
        ["Langsame Teile beschleunigen.", "Spiele jeden Teil mit 2× bis 16× ab, etwa beim Warten auf eine Seite."],
        ["Zuschneiden.", "Behalte nur den Teil des Bildschirms, der zählt."],
        ["Klick-Ringe.", "Jeder Klick ist sichtbar, so verlieren Zuschauer den Cursor nie."],
        ["Kameraformen.", "Kreis, abgerundet oder eckig, mit Rahmen und Schatten."],
        ["Funktioniert ohne Cloudflare.", "Aufnahmen bleiben in deinem Browser, bis du sie exportierst."],
      ],
    },
    screenshot: {
      tag: "Screenshot-Modus",
      suffix: "",
      title: "Der Slack-Roman, den du nicht schreiben musst.",
      body: "Schnapp dir einen Teil der Seite, markiere ihn und teile einen Link.",
      features: [
        ["Beliebiger Bereich oder ganze Seite.", "Zieh über einen Teil oder nimm die ganze Seite von oben bis unten auf."],
        ["Markieren.", "Pfeile, Rahmen, Stift, Textmarker und Text."],
        ["Private Details verbergen.", "Verstecke E-Mails, Namen und Nummern, bevor du teilst."],
        ["Mit einer Taste kopieren.", "Drück ⌘C und füge es überall ein."],
        ["Einen Link teilen.", "In deinem Cloudflare gespeichert, öffnet sich in jedem Browser."],
        ["Neben deinen Videos.", "Jeder Screenshot liegt in deiner Bibliothek bei deinen Aufnahmen."],
      ],
    },
  },
  chapters: {
    record: "Aufnehmen",
    stop: "Stoppen & kopieren",
    share: "Einfügen & teilen",
    background: "Hintergrund",
    zoom: "Auto-Zoom",
    text: "Text hinzufügen",
    cursor: "Ruhiger Cursor",
    camera: "Kamera wechseln",
    blur: "Verpixeln",
    nocam: "Ohne Kamera",
  },
  compare: {
    title: "So schneidet Showthrough ab.",
    body: "Die Tools, mit denen es meist verglichen wird, nebeneinander.",
    rows: [
      { label: "Preis", cells: ["Kostenlos oder einmal zahlen", "18 $ pro Person, jeden Monat", "12 $ pro Person im Monat (Pro)", "29 $ im Monat oder 9 $ im Monat bei jährlicher Zahlung", "79 $ einmalig"] },
      { label: "Kostenloser Plan", cells: ["Kein Video- oder Zeitlimit", "25 Videos, je 5 Minuten", "25 Links im Monat, je 5 Minuten", false, "Kostenlos testen"] },
      { label: "Dein ganzes Team, ein Preis", cells: [true, false, false, false, false] },
      { label: "Wo die Videos liegen", cells: ["Dein eigenes Cloudflare", "Server von Loom", "Caps Cloud oder dein eigenes S3", "Dein Mac; Links auf deren Servern", "Dein Mac; Links auf deren Servern"] },
      { label: "Link zum Teilen, sobald du stoppst", cells: [true, true, true, true, true] },
      { label: "Auto-Zoom, Hintergründe, ruhiger Cursor", cells: [true, false, true, true, true] },
      { label: "Läuft auf", cells: ["Chrome auf jedem Computer, Mac-App bald", "Chrome, Mac, Windows, Smartphones", "Mac, Windows, Linux", "Nur Mac", "Nur Mac"] },
    ],
    note: "Preise von der Preisseite des jeweiligen Anbieters, Dezember 2026. Bei Loom ist es der Monatspreis des Business-Plans.",
    yes: "Ja",
    no: "Nein",
  },
  founder: {
    title: "Warum ich Showthrough gebaut habe",
    paras: [
      "Hallo, ich bin {avatar} **Harsh**. Ich baue Produkte im Internet.",
      "Davor war ich freiberuflich als Designer und Entwickler tätig, und {loom} war das Tool, das ich am meisten genutzt habe. Fast jedes Update für Kunden war ein Video, und das hat mir viel Zeit gespart.",
      "Im kostenlosen Plan bedeutete das **5-Minuten-Limit**, dass ich zwei oder drei Videos aufnehmen musste, um eine Sache zu erklären. Also habe ich bezahlt. Dann haben zwei oder drei Leute mit mir gearbeitet, und weil Loom **pro Person und Monat** abrechnet, wurde die Rechnung immer höher.",
    ],
    listIntro: "Also habe ich {showthrough} mit drei Dingen im Kopf gebaut:",
    principles: [
      ["Einmal zahlen.", "Ein Preis, auch für dein ganzes Team. Keine Lizenzen pro Person, keine monatliche Rechnung."],
      ["Deine Videos bleiben deine.", "Sie liegen in deinem eigenen Cloudflare-Konto, nicht auf meinen Servern. Auch wenn du Showthrough nicht mehr nutzt, bleiben sie."],
      ["Kostenlos, ohne Limits, die im Weg stehen.", "Kein Videolimit und kein Zeitlimit, also ist eine Erklärung ein Video."],
    ],
    email: "Übrigens lese ich jede E-Mail selbst:",
    role: "Gründer von Showthrough",
  },
  mac: {
    title: "Showthrough für Mac.",
    body: "Nimm jede App auf, nicht nur Chrome. Kamera und Steuerung schweben über allem, und der Link ist bereit, sobald du stoppst.",
    features: [
      ["Jede App, jedes Fenster", "Nimm den ganzen Bildschirm, ein Fenster oder nur einen Bereich auf."],
      ["Teilen oder lokal behalten", "Lade schon beim Sprechen in dein Cloudflare hoch oder speichere eine MP4 auf deinem Mac."],
      ["Ein Tastenkürzel", "Starten, stoppen und teilen, ohne deine Arbeit zu verlassen."],
    ],
    button: "Preise ansehen",
    note: "Jeder bezahlte Plan enthält Mac-Lizenzen: {ind} mit Individual ({price} $), {team} mit Team.",
    soon: "Demnächst",
    available: "Jetzt verfügbar",
    live: "Die Mac-App ist da",
    units: { d: "Tage", h: "Stunden", m: "Minuten", s: "Sekunden" },
    timer: "Zeit bis zum Start der Mac-App",
  },
};

const fr: LandingCopy = {
  modes: {
    instant: {
      tag: "Mode Instant",
      suffix: "",
      title: "Le point d’équipe dont vous pouvez vous passer.",
      body: "Enregistrez en un clic. Arrêtez, et le lien est déjà dans votre presse-papiers.",
      features: [
        ["Un clic pour enregistrer.", "Écran, caméra, micro et son de l’onglet, directement depuis Chrome."],
        ["Lien prêt dès l’arrêt.", "La vidéo s’envoie pendant que vous parlez et arrive dans votre presse-papiers."],
        ["Commentaires et réactions.", "Les retours tombent à la seconde exacte concernée, et vous voyez les vues."],
        ["Retouches rapides.", "Coupez, raccourcissez, mettez en sourdine et floutez dans le navigateur."],
        ["Stocké dans votre Cloudflare.", "Vos vidéos ne sont jamais sur nos serveurs."],
        ["Notifications en direct.", "Sachez dès que quelqu’un regarde, commente ou réagit."],
        ["Tout le monde peut regarder.", "Le lien s’ouvre dans n’importe quel navigateur ou téléphone, sans compte."],
        ["Toute votre équipe.", "Une bibliothèque partagée où tout le monde enregistre, sans prix par personne."],
        ["Choisissez qui la voit.", "Partagez une vidéo avec toute l’équipe ou seulement avec les personnes choisies."],
        ["Dossiers.", "Séparez clients et projets."],
        ["Boutons sous les vidéos.", "Réserver un appel, ouvrir un document ou essayer votre produit."],
        ["Importez vos vidéos.", "Ajoutez les MP4 que vous avez déjà et partagez-les comme vos enregistrements."],
        ["Votre photo à la place de la caméra.", "Caméra coupée ? Votre visage s’affiche quand même dans le coin."],
        ["Téléchargement en MP4.", "Gardez une copie de chaque enregistrement sur votre ordinateur."],
      ],
    },
    studio: {
      tag: "Mode Studio",
      suffix: "",
      title: "La démo qui fait vendre.",
      body: "Zooms, curseur fluide et arrière-plan, ajoutés pour vous. Peaufinez, puis exportez.",
      features: [
        ["Zooms sur vos clics.", "L’image suit ce que vous faites, automatiquement."],
        ["Curseur fluide.", "Les mouvements de souris hésitants deviennent calmes et faciles à suivre."],
        ["Arrière-plans.", "Dégradés, couleurs, fonds d’écran ou votre propre image."],
        ["Dispositions de la caméra.", "Coin, grande, côte à côte ou plein cadre, avec changement en cours de vidéo."],
        ["Format.", "Large, vertical, carré ou portrait, pour chaque plateforme."],
        ["Exporter ou partager.", "Téléchargez un MP4 ou enregistrez-le dans votre Cloudflare sous forme de lien."],
        ["Texte sur la vidéo.", "Titres, sous-titres et annotations, placés où vous voulez."],
        ["Floutez les infos privées.", "Floutez ou pixelisez e-mails, noms et clés tant qu’ils sont visibles."],
        ["Coupez et raccourcissez.", "Retirez le début, la fin et les erreurs entre les deux."],
        ["Accélérez les passages lents.", "Lisez n’importe quel passage de 2× à 16×, comme l’attente d’un chargement."],
        ["Recadrage.", "Ne gardez que la partie de l’écran qui compte."],
        ["Cercles de clic.", "Chaque clic se voit, le curseur n’est jamais perdu."],
        ["Formes de caméra.", "Rond, arrondi ou carré, avec bordure et ombre."],
        ["Fonctionne sans Cloudflare.", "Les enregistrements restent dans votre navigateur jusqu’à l’export."],
      ],
    },
    screenshot: {
      tag: "Mode Capture",
      suffix: "",
      title: "Le pavé Slack que vous n’aurez pas à écrire.",
      body: "Capturez une partie de la page, annotez-la et partagez un lien.",
      features: [
        ["Une zone ou la page entière.", "Sélectionnez une partie, ou capturez toute la page de haut en bas."],
        ["Annotez.", "Flèches, cadres, stylo, surligneur et texte."],
        ["Floutez les infos privées.", "Masquez e-mails, noms et numéros avant de partager."],
        ["Copie en une touche.", "Appuyez sur ⌘C et collez-la n’importe où."],
        ["Partagez un lien.", "Enregistrée dans votre Cloudflare, elle s’ouvre dans n’importe quel navigateur."],
        ["À côté de vos vidéos.", "Chaque capture rejoint votre bibliothèque avec vos enregistrements."],
      ],
    },
  },
  chapters: {
    record: "Enregistrer",
    stop: "Arrêter et copier",
    share: "Coller et partager",
    background: "Arrière-plan",
    zoom: "Zoom auto",
    text: "Ajouter du texte",
    cursor: "Curseur fluide",
    camera: "Changer de caméra",
    blur: "Flou",
    nocam: "Sans caméra",
  },
  compare: {
    title: "Showthrough face aux autres.",
    body: "Les outils auxquels on le compare le plus souvent, côte à côte.",
    rows: [
      { label: "Prix", cells: ["Gratuit, ou un seul paiement", "18 $ par personne, chaque mois", "12 $ par personne et par mois (Pro)", "29 $ par mois, ou 9 $ par mois à l’année", "79 $ une fois"] },
      { label: "Offre gratuite", cells: ["Aucune limite de vidéos ni de durée", "25 vidéos de 5 minutes", "25 liens par mois, de 5 minutes", false, "Essai gratuit"] },
      { label: "Toute votre équipe, un seul prix", cells: [true, false, false, false, false] },
      { label: "Où sont les vidéos", cells: ["Votre propre Cloudflare", "Les serveurs de Loom", "Le cloud de Cap, ou votre propre S3", "Votre Mac ; liens sur leurs serveurs", "Votre Mac ; liens sur leurs serveurs"] },
      { label: "Lien de partage dès l’arrêt", cells: [true, true, true, true, true] },
      { label: "Zoom auto, arrière-plans, curseur fluide", cells: [true, false, true, true, true] },
      { label: "Fonctionne sur", cells: ["Chrome sur tout ordinateur, app Mac bientôt", "Chrome, Mac, Windows, mobiles", "Mac, Windows, Linux", "Mac uniquement", "Mac uniquement"] },
    ],
    note: "Prix relevés sur la page tarifs de chaque entreprise, décembre 2026. Pour Loom, prix mensuel de l’offre Business.",
    yes: "Oui",
    no: "Non",
  },
  founder: {
    title: "Pourquoi j’ai créé Showthrough",
    paras: [
      "Bonjour, je suis {avatar} **Harsh**. Je crée des produits sur Internet.",
      "Avant ça, j’étais designer et développeur freelance, et {loom} était l’outil que j’utilisais le plus. Presque chaque point avec un client passait par une vidéo, et ça me faisait gagner beaucoup de temps.",
      "Avec l’offre gratuite, la **limite de 5 minutes** m’obligeait à enregistrer deux ou trois vidéos pour expliquer une seule chose. Alors j’ai payé. Puis deux ou trois personnes ont commencé à travailler avec moi, et comme Loom facture **par personne, chaque mois**, la note n’arrêtait pas de grimper.",
    ],
    listIntro: "Alors j’ai créé {showthrough} avec trois idées en tête :",
    principles: [
      ["Un seul paiement.", "Un seul prix, même pour toute votre équipe. Pas de licence par personne, pas de facture mensuelle."],
      ["Vos vidéos restent à vous.", "Elles sont dans votre propre compte Cloudflare, pas sur mes serveurs. Même si vous arrêtez Showthrough, elles restent."],
      ["Gratuit, sans limites qui gênent.", "Aucune limite de vidéos ni de durée : une explication, une vidéo."],
    ],
    email: "Et je lis chaque e-mail moi-même :",
    role: "Fondateur de Showthrough",
  },
  mac: {
    title: "Showthrough pour Mac.",
    body: "Enregistrez n’importe quelle app, pas seulement Chrome. Votre caméra et les commandes restent au-dessus de tout, et le lien est prêt dès que vous arrêtez.",
    features: [
      ["N’importe quelle app ou fenêtre", "Enregistrez tout l’écran, une fenêtre ou juste une zone."],
      ["Partager ou garder en local", "Envoyez vers votre Cloudflare pendant que vous parlez, ou enregistrez un MP4 sur votre Mac."],
      ["Un seul raccourci", "Démarrez, arrêtez et partagez sans quitter ce que vous faites."],
    ],
    button: "Voir les tarifs",
    note: "Chaque formule payante inclut des licences Mac : {ind} avec Individual ({price} $), {team} avec Team.",
    soon: "Bientôt",
    available: "Disponible",
    live: "L’app Mac est disponible",
    units: { d: "jours", h: "heures", m: "minutes", s: "secondes" },
    timer: "Temps avant le lancement de l’app Mac",
  },
};

const ja: LandingCopy = {
  modes: {
    instant: {
      tag: "Instantモード",
      suffix: "",
      title: "出なくていいスタンドアップ。",
      body: "ワンクリックで録画。止めた時には、リンクがもうクリップボードに。",
      features: [
        ["ワンクリックで録画。", "画面、カメラ、マイク、タブの音声をChromeからそのまま。"],
        ["止めたらすぐリンク。", "話している間にアップロードされ、クリップボードに入ります。"],
        ["コメントとリアクション。", "フィードバックは該当する秒数にぴったり付き、再生数も見られます。"],
        ["かんたん編集。", "トリミング、カット、ミュート、ぼかしをブラウザで。"],
        ["保存先はあなたのCloudflare。", "動画が私たちのサーバーに置かれることはありません。"],
        ["リアルタイム通知。", "誰かが見た・コメントした・リアクションした瞬間にわかります。"],
        ["誰でも視聴できる。", "リンクはどのブラウザやスマホでも開け、アカウントは不要です。"],
        ["チーム全員で。", "全員が録画する共有ライブラリ。人数課金はありません。"],
        ["見せる相手を選べる。", "チーム全員か、選んだ人だけに動画を共有。"],
        ["フォルダ。", "クライアントやプロジェクトごとに整理。"],
        ["動画の下にボタン。", "打ち合わせ予約、資料を開く、製品を試すなど。"],
        ["手持ちの動画をアップロード。", "すでにあるMP4を追加して、録画と同じように共有。"],
        ["カメラの代わりに写真。", "カメラがオフでも、隅にあなたの顔が表示されます。"],
        ["MP4でダウンロード。", "どの録画もパソコンにコピーを保存できます。"],
      ],
    },
    studio: {
      tag: "Studioモード",
      suffix: "",
      title: "売れるデモを。",
      body: "ズーム、なめらかなカーソル、背景が自動で付きます。仕上げてから書き出しましょう。",
      features: [
        ["クリックに合わせてズーム。", "操作に合わせて画面が自動で追いかけます。"],
        ["なめらかなカーソル。", "ぶれたマウスの動きも、落ち着いて見やすく。"],
        ["背景。", "グラデーション、単色、壁紙、または自分の画像。"],
        ["カメラレイアウト。", "隅、大きめ、横並び、全画面。動画の途中で切り替えも。"],
        ["アスペクト比。", "横長、縦長、正方形、ポートレート。どのプラットフォームにも。"],
        ["書き出しまたは共有。", "MP4でダウンロード、またはCloudflareに保存してリンクに。"],
        ["動画にテキスト。", "タイトル、キャプション、注釈を好きな位置に。"],
        ["個人情報をぼかす。", "メール、名前、キーを、表示されている間だけぼかしやモザイクで隠せます。"],
        ["トリミングとカット。", "最初と最後、途中のミスを取り除けます。"],
        ["遅い部分を早送り。", "ページの読み込み待ちなど、どの部分も2×〜16×で再生。"],
        ["切り抜き。", "画面の必要な部分だけを残せます。"],
        ["クリックリング。", "クリックがすべて見えるので、カーソルを見失いません。"],
        ["カメラの形。", "円、角丸、四角。枠線と影も付けられます。"],
        ["Cloudflareなしでも使える。", "書き出すまで、録画はブラウザに保存されます。"],
      ],
    },
    screenshot: {
      tag: "Screenshotモード",
      suffix: "",
      title: "書かなくていいSlackの長文。",
      body: "ページの好きな部分を切り取り、書き込んで、リンクで共有。",
      features: [
        ["好きな範囲か、ページ全体。", "ドラッグで範囲を選ぶか、ページ全体を上から下まで。"],
        ["書き込み。", "矢印、四角、ペン、マーカー、テキスト。"],
        ["個人情報をぼかす。", "共有する前に、メール、名前、番号を隠せます。"],
        ["キー1つでコピー。", "⌘Cを押せば、どこにでも貼り付けられます。"],
        ["リンクで共有。", "Cloudflareに保存され、どのブラウザでも開けます。"],
        ["動画と同じ場所に。", "スクリーンショットも録画と一緒にライブラリに並びます。"],
      ],
    },
  },
  chapters: {
    record: "録画",
    stop: "停止してコピー",
    share: "貼り付けて共有",
    background: "背景",
    zoom: "自動ズーム",
    text: "テキスト追加",
    cursor: "なめらかなカーソル",
    camera: "カメラ切り替え",
    blur: "ぼかし",
    nocam: "カメラなし",
  },
  compare: {
    title: "Showthroughと他のツールの比較",
    body: "よく比べられるツールを並べてみました。",
    rows: [
      { label: "価格", cells: ["無料、または一回払い", "1人あたり月18ドル", "1人あたり月12ドル（Pro）", "月29ドル、年払いなら月9ドル", "79ドル（一回払い）"] },
      { label: "無料プラン", cells: ["本数・時間の制限なし", "25本まで、各5分", "月25リンク、各5分", false, "無料で試せる"] },
      { label: "チーム全員で1つの価格", cells: [true, false, false, false, false] },
      { label: "動画の保存先", cells: ["あなた自身のCloudflare", "Loomのサーバー", "Capのクラウド、または自分のS3", "あなたのMac（リンクは各社のサーバー）", "あなたのMac（リンクは各社のサーバー）"] },
      { label: "止めた瞬間に共有リンク", cells: [true, true, true, true, true] },
      { label: "自動ズーム・背景・なめらかなカーソル", cells: [true, false, true, true, true] },
      { label: "対応環境", cells: ["どのパソコンでもChrome、Macアプリは近日公開", "Chrome、Mac、Windows、スマホ", "Mac、Windows、Linux", "Macのみ", "Macのみ"] },
    ],
    note: "価格は2026年12月時点の各社料金ページより。LoomはBusinessプランの月払い価格です。",
    yes: "あり",
    no: "なし",
  },
  founder: {
    title: "Showthroughをつくった理由",
    paras: [
      "こんにちは、{avatar} **Harsh**です。インターネットでプロダクトをつくっています。",
      "その前はフリーランスのデザイナー兼開発者で、いちばん使っていたツールが{loom}でした。クライアントへの報告はほとんど動画で、おかげでたくさんの時間を節約できました。",
      "無料プランでは**5分の制限**があり、1つのことを説明するのに2〜3本の動画を撮る必要がありました。だから有料にしました。その後2〜3人と一緒に働くようになると、Loomは**1人ごと・毎月**課金されるので、請求額はどんどん増えていきました。",
    ],
    listIntro: "そこで、3つのことを大切に{showthrough}をつくりました。",
    principles: [
      ["一回払い。", "チーム全員でも価格は1つ。人数課金も毎月の請求もありません。"],
      ["動画はあなたのもの。", "動画は私のサーバーではなく、あなた自身のCloudflareアカウントに保存されます。Showthroughをやめても、動画は残ります。"],
      ["無料で、邪魔な制限なし。", "本数制限も時間制限もないので、1つの説明は1本の動画で済みます。"],
    ],
    email: "ちなみに、メールはすべて私自身が読んでいます：",
    role: "Showthrough創業者",
  },
  mac: {
    title: "Showthrough for Mac",
    body: "Chromeだけでなく、どのアプリでも録画できます。カメラと操作ボタンはすべての上に表示され、止めた瞬間にリンクが用意されます。",
    features: [
      ["どのアプリ、どのウィンドウでも", "画面全体、1つのウィンドウ、または一部の範囲を録画。"],
      ["共有も、ローカル保存も", "話しながらCloudflareにアップロード、またはMacにMP4で保存。"],
      ["ショートカット1つで", "作業を離れずに、開始・停止・共有。"],
    ],
    button: "料金を見る",
    note: "有料プランにはすべてMacライセンスが付きます：Individual（${price}）は{ind}台、Teamは{team}台。",
    soon: "近日公開",
    available: "公開中",
    live: "Macアプリ公開中",
    units: { d: "日", h: "時間", m: "分", s: "秒" },
    timer: "Macアプリ公開までの時間",
  },
};

const copies: Record<Locale, LandingCopy> = { en, de, fr, ja };
export const landingCopy = (locale: Locale = "en") => copies[locale] ?? en;
