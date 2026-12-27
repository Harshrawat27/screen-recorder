import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Post } from "@/lib/blog";
import { blogTwinsDe } from "@/lib/i18n/blog-map";

// German blog posts (/de/blog). Written for German searches (see the keyword research doc),
// not word-for-word translations. `en` is the English post on the same topic, for hreflang.
// Prices and steps are the ones checked for the English posts; update both when they change.
//
// Showthrough in every post: free with no video or time limit, a link the moment you stop,
// videos in your own Cloudflare, and "einmal zahlen" linking to the German pricing (/de#pricing).

export type PostDe = Post & { en?: string };

function Keys({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}

function Hero({ src, alt }: { src: string; alt: string }) {
  return (
    <figure>
      <Image src={src} alt={alt} width={1600} height={900} sizes="(min-width: 768px) 720px, 100vw" priority />
    </figure>
  );
}

function Faqs({ items }: { items: { q: string; a: string }[] }) {
  return (
    <>
      <h2>Häufige Fragen</h2>
      {items.map((f) => (
        <div key={f.q}>
          <h3>{f.q}</h3>
          <p>{f.a}</p>
        </div>
      ))}
    </>
  );
}

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const PRICING = "/de#pricing";

/* ---------- Bildschirmaufnahme (hub) ---------- */

const hubFaqs = [
  {
    q: "Wie mache ich eine Bildschirmaufnahme am PC?",
    a: "Unter Windows 11 drückst du Windows + Umschalt + R und wählst einen Bereich aus. Unter Windows 10 öffnest du die App, die du aufnehmen willst, und drückst Windows + Alt + R für die Xbox Game Bar.",
  },
  {
    q: "Wie nehme ich meinen Bildschirm am Mac auf?",
    a: "Drücke Umschalt + Befehl + 5, wähle den ganzen Bildschirm, ein Fenster oder einen Bereich und klicke auf Aufnehmen. Die Datei landet als .mov auf dem Schreibtisch.",
  },
  {
    q: "Kann ich den Bildschirm mit Ton aufnehmen?",
    a: "Ja. Dein Mikrofon nehmen alle eingebauten Tools auf. Den Ton vom Computer selbst nehmen das Snipping Tool unter Windows 11 und ab macOS 27 auch der Mac auf. Im Browser nimmt eine Chrome-Erweiterung den Ton des Tabs auf.",
  },
  {
    q: "Gibt es eine kostenlose Bildschirmaufnahme ohne Zeitlimit?",
    a: "Ja. Die eingebauten Tools von Windows, Mac und Chromebook haben kein festes Zeitlimit. Showthrough ist ebenfalls kostenlos, ohne Video- oder Zeitlimit, und gibt dir direkt einen Link statt einer Datei.",
  },
  {
    q: "Wie erstelle ich ein Bildschirmvideo?",
    a: "Mit dem eingebauten Tool deines Computers: unter Windows 11 Windows + Umschalt + R, am Mac Umschalt + Befehl + 5, am Chromebook Umschalt + Strg + Fenster anzeigen. Du bekommst eine Videodatei. Mit einer Chrome-Erweiterung wie Showthrough nimmst du Bildschirm, Kamera und Stimme auf und bekommst direkt einen Link.",
  },
  {
    q: "Wie verschicke ich eine Bildschirmaufnahme?",
    a: "Eine Datei musst du hochladen, zum Beispiel in einen Cloud-Speicher, und die Freigabe einstellen. Schneller geht es mit einem Recorder, der dir beim Stoppen einen Link kopiert, wie Showthrough.",
  },
];

const hub: PostDe = {
  slug: "bildschirmaufnahme",
  title: "Bildschirmaufnahme: So nimmst du deinen Bildschirm auf (Windows, Mac, Chrome)",
  metaTitle: "Bildschirmaufnahme: Bildschirm aufnehmen, so geht’s",
  description:
    "Bildschirm aufnehmen und ein Bildschirmvideo erstellen unter Windows, auf dem Mac, am Chromebook und in Chrome: Tastenkürzel, mit Ton, und wie du es als Link teilst.",
  excerpt: "Die schnellsten Wege, deinen Bildschirm aufzunehmen, auf jedem Computer, mit Ton, und wie du das Video danach verschickst.",
  published: "2026-11-29",
  updated: "2026-12-02",
  readingMinutes: 6,
  image: {
    src: "/blog/bildschirmaufnahme.webp",
    alt: "Drei Laptops mit Windows, Mac und Chromebook, jeder mit einem gestrichelten orangefarbenen Aufnahmerahmen und einem roten Aufnahmepunkt",
    width: 1600,
    height: 900,
  },
  faqs: hubFaqs,
  Body: () => (
    <>
      <p>
        Jeder Computer kann seinen Bildschirm schon aufnehmen und daraus ein Bildschirmvideo machen, ohne dass du etwas installierst. Du musst nur
        das richtige Tastenkürzel kennen. Hier
        findest du für Windows, Mac, Chromebook und Chrome den schnellsten Weg, wie du deinen Ton mit aufnimmst und was du tust, wenn jemand anderes
        das Video sehen soll.
      </p>

      <Hero src="/blog/bildschirmaufnahme.webp" alt="Drei Laptops mit Windows, Mac und Chromebook, jeder mit einem gestrichelten orangefarbenen Aufnahmerahmen und einem roten Aufnahmepunkt" />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Windows 11: <Keys>Windows</Keys> + <Keys>Umschalt</Keys> + <Keys>R</Keys>. Windows 10:{" "}
          <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>. Mac: <Keys>Umschalt</Keys> + <Keys>Befehl</Keys> + <Keys>5</Keys>.
          Chromebook: <Keys>Umschalt</Keys> + <Keys>Strg</Keys> + <Keys>Fenster anzeigen</Keys>. Du willst einen Link statt einer Datei?{" "}
          <Link href="/de">Showthrough</Link> ist kostenlos, ohne Video- und Zeitlimit.
        </p>
      </div>

      <h2>Die Tastenkürzel im Überblick</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">System</th>
            <th scope="col">Tastenkürzel</th>
            <th scope="col">Eingebautes Tool</th>
            <th scope="col">Datei landet in</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Windows 11</th>
            <td>Windows + Umschalt + R</td>
            <td>Snipping Tool</td>
            <td>Videos &gt; Bildschirmaufnahmen (MP4)</td>
          </tr>
          <tr>
            <th scope="row">Windows 10 und 11</th>
            <td>Windows + Alt + R</td>
            <td>Xbox Game Bar</td>
            <td>Videos &gt; Aufzeichnungen (MP4)</td>
          </tr>
          <tr>
            <th scope="row">Mac</th>
            <td>Umschalt + Befehl + 5</td>
            <td>Bildschirmfoto-Werkzeug</td>
            <td>Schreibtisch (.mov)</td>
          </tr>
          <tr>
            <th scope="row">Chromebook</th>
            <td>Umschalt + Strg + Fenster anzeigen</td>
            <td>Bildschirmaufnahme</td>
            <td>Downloads (.webm)</td>
          </tr>
          <tr>
            <th scope="row">Chrome (jeder Computer)</th>
            <td>Klick auf das Erweiterungssymbol</td>
            <td>Eine Erweiterung wie Showthrough</td>
            <td>Ein Link zum Teilen</td>
          </tr>
        </tbody>
      </table>

      <h2>Bildschirmaufnahme unter Windows</h2>
      <p>
        Unter <strong>Windows 11</strong> ist das Snipping Tool der einfachste Weg. Drücke <Keys>Windows</Keys> + <Keys>Umschalt</Keys> +{" "}
        <Keys>R</Keys>, zieh einen Rahmen um den Bereich, den du aufnehmen willst, und klicke auf Start. In aktuellen Versionen schaltest du in der
        Leiste dein Mikrofon und den Systemton (den Ton vom Computer) dazu.
      </p>
      <p>
        Unter <strong>Windows 10</strong> nimmst du mit der Xbox Game Bar auf: Öffne die App, die du zeigen willst, und drücke{" "}
        <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>. Sie nimmt immer nur ein App-Fenster auf, nicht den Desktop. Alle Schritte, auch
        mit PowerPoint, stehen in der Anleitung <Link href="/de/blog/bildschirmaufnahme-windows">Bildschirmaufnahme unter Windows 11 und 10</Link>.
      </p>

      <h2>Bildschirmaufnahme am Mac</h2>
      <p>
        Drücke <Keys>Umschalt</Keys> + <Keys>Befehl</Keys> + <Keys>5</Keys>. Unten erscheint eine Leiste: Wähle den ganzen Bildschirm, ein Fenster
        oder einen Bereich, such unter „Optionen“ dein Mikrofon aus und klicke auf „Aufnehmen“. Gestoppt wird mit <Keys>Befehl</Keys> +{" "}
        <Keys>Control</Keys> + <Keys>Esc</Keys>. Den Ton aus Apps nimmt der Mac erst ab macOS 27 mit auf. Mehr dazu in{" "}
        <Link href="/de/blog/bildschirmaufnahme-mac">Bildschirmaufnahme am Mac mit Ton</Link>.
      </p>

      <h2>Bildschirmaufnahme am Chromebook</h2>
      <p>
        Drücke <Keys>Umschalt</Keys> + <Keys>Strg</Keys> + <Keys>Fenster anzeigen</Keys>. Hat deine Tastatur diese Taste nicht, geht auch{" "}
        <Keys>Strg</Keys> + <Keys>Umschalt</Keys> + <Keys>F5</Keys>. Wähle „Bildschirmaufnahme“, über das Zahnrad schaltest du Mikrofon,
        Geräteton und die Kamera dazu. Gestoppt wird mit <Keys>Suche</Keys> + <Keys>Umschalt</Keys> + <Keys>X</Keys>. Die Datei liegt danach als
        .webm im Ordner „Downloads“.
      </p>

      <h2>Bildschirmaufnahme in Chrome, auf jedem Computer</h2>
      <p>
        Chrome selbst hat unter Windows und Mac keinen eingebauten Recorder, aber eine Erweiterung schon. Der Vorteil: Sie funktioniert auf jedem
        Computer gleich, nimmt Kamera, Stimme und den Ton des Tabs auf, und du musst nichts installieren außer der Erweiterung.
      </p>
      <p>
        Ich habe dafür <Link href="/de">Showthrough</Link> gebaut. Du klickst auf das Symbol, nimmst Bildschirm, Kamera und Stimme auf, und
        sobald du stoppst, ist ein Link in deiner Zwischenablage. Wer ihn öffnet, schaut im Browser zu, ohne Konto. Es gibt kein Video- und kein
        Zeitlimit, und die Videos liegen in deinem eigenen Cloudflare-Konto, nicht auf unseren Servern. Das Verbinden ist ein Klick, den Rest
        richten wir ein.
      </p>

      <h2>Ein Bildschirmvideo mit Ton aufnehmen</h2>
      <ul>
        <li>
          <strong>Deine Stimme (Mikrofon):</strong> nehmen alle eingebauten Tools auf. Prüfe vor dem Start, ob das Mikrofon eingeschaltet ist; das
          ist der häufigste Grund für Videos ohne Ton.
        </li>
        <li>
          <strong>Ton vom Computer (Systemton):</strong> das Snipping Tool unter Windows 11 in aktuellen Versionen, die Game Bar, der Mac ab macOS
          27 und das Chromebook („Geräteton“).
        </li>
        <li>
          <strong>Ton aus einem Browser-Tab:</strong> eine Chrome-Erweiterung wie Showthrough nimmt ihn zusammen mit deiner Stimme auf, ohne
          zusätzliche Einstellungen.
        </li>
      </ul>

      <h2>Datei oder Link?</h2>
      <p>
        Die eingebauten Tools speichern eine Datei. Das ist gut, wenn du das Video behalten oder schneiden willst. Wenn ein Kunde oder dein Team
        es sehen soll, wird es umständlich: Zehn Minuten Video sind für die meisten E-Mail-Anhänge zu groß, und Hochladen plus Freigabe dauert oft
        länger als die Aufnahme.
      </p>
      <p>
        Ich habe jahrelang für Kunden in Deutschland und ganz Europa gearbeitet, von Delhi aus, 3,5 bis 4,5 Stunden Zeitverschiebung entfernt.
        Statt ein Meeting-Fenster zu suchen, das für beide passt, habe ich kurze Videos geschickt: aufnehmen, Link senden, und der Kunde schaut,
        wenn sein Tag beginnt. Dafür muss das Video ein Link sein, keine Datei.
      </p>
      <p>
        Dafür ist ein Link besser. Mit Showthrough nimmst du kostenlos auf, ohne Limits, und teilst den Link sofort. Wenn du später Kommentare,
        Benachrichtigungen und dein ganzes Team willst, <Link href={PRICING}>zahlst du einmal</Link>, kein Abo. Welche Programme es sonst gibt,
        steht in <Link href="/de/blog/bildschirmaufnahme-programme">die besten Programme für Bildschirmaufnahmen</Link>.
      </p>

      <Faqs items={hubFaqs} />
    </>
  ),
};

/* ---------- Windows ---------- */

const windowsFaqs = [
  {
    q: "Wie mache ich unter Windows 11 eine Bildschirmaufnahme mit Ton?",
    a: "Drücke Windows + Umschalt + R, wähle den Bereich und schalte in der Leiste das Mikrofon und den Systemton ein, bevor du auf Start klickst. Fehlen die Schalter, aktualisiere das Snipping Tool im Microsoft Store.",
  },
  {
    q: "Wo werden Bildschirmaufnahmen unter Windows gespeichert?",
    a: "Aufnahmen aus dem Snipping Tool landen unter Videos > Bildschirmaufnahmen, Aufnahmen aus der Xbox Game Bar unter Videos > Aufzeichnungen, jeweils als MP4.",
  },
  {
    q: "Warum funktioniert Windows + Umschalt + R nicht?",
    a: "Die Bildschirmaufnahme im Snipping Tool gibt es nur unter Windows 11. Aktualisiere Windows und das Snipping Tool. Unter Windows 10 nimmst du mit der Xbox Game Bar oder PowerPoint auf.",
  },
  {
    q: "Kann ich unter Windows 10 den ganzen Bildschirm aufnehmen?",
    a: "Mit der Xbox Game Bar nicht, sie nimmt nur ein App-Fenster auf. PowerPoint (Einfügen > Bildschirmaufzeichnung) nimmt einen beliebigen Bereich oder den ganzen Bildschirm auf.",
  },
  {
    q: "Gibt es ein Zeitlimit?",
    a: "Die eingebauten Windows-Tools haben kein festes Zeitlimit; begrenzt wird es durch den freien Speicherplatz. Showthrough hat ebenfalls kein Video- oder Zeitlimit und speichert in deinem eigenen Cloudflare.",
  },
];

const windows: PostDe = {
  slug: "bildschirmaufnahme-windows",
  en: "how-to-screen-record-on-windows",
  title: "Bildschirmaufnahme unter Windows 11 und 10 (mit Ton)",
  metaTitle: "Bildschirmaufnahme Windows 11 und 10, mit Ton",
  description:
    "Bildschirmaufnahme unter Windows 11 mit dem Snipping Tool, unter Windows 10 mit der Xbox Game Bar oder PowerPoint. Mit Ton, Speicherort und Tipps zum Teilen.",
  excerpt: "Drei kostenlose Wege, unter Windows den Bildschirm aufzunehmen, mit Ton, wo die Dateien landen und was hilft, wenn etwas nicht klappt.",
  published: "2026-11-29",
  updated: "2026-11-29",
  readingMinutes: 6,
  image: {
    src: "/blog/how-to-screen-record-on-windows.webp",
    alt: "Ein Laptop mit einem gestrichelten orangefarbenen Auswahlrahmen um ein App-Fenster, einem Aufnahmeknopf und einem Mikrofon",
    width: 1600,
    height: 900,
  },
  faqs: windowsFaqs,
  Body: () => (
    <>
      <p>
        Windows kann den Bildschirm von Haus aus aufnehmen, du musst nichts installieren. Welches Tool du nimmst, hängt von deiner Version ab:
        Windows 11 hat das Snipping Tool, Windows 10 und 11 haben die Xbox Game Bar, und mit Microsoft Office kann auch PowerPoint aufnehmen. Hier
        sind alle drei, wie du Ton aufnimmst, wo die Dateien landen und wie du ein Video schnell verschickst.
      </p>

      <Hero
        src="/blog/how-to-screen-record-on-windows.webp"
        alt="Ein Laptop mit einem gestrichelten orangefarbenen Auswahlrahmen um ein App-Fenster, einem Aufnahmeknopf und einem Mikrofon"
      />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Unter Windows 11 drückst du <Keys>Windows</Keys> + <Keys>Umschalt</Keys> + <Keys>R</Keys>, ziehst einen
          Bereich auf, klickst auf Start und danach auf Stopp. Das Video landet als MP4 unter Videos &gt; Bildschirmaufnahmen. Unter Windows 10
          öffnest du die App und drückst <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>. Für einen Link statt einer Datei ist{" "}
          <Link href="/de">Showthrough</Link> kostenlos, ohne Video- und Zeitlimit.
        </p>
      </div>

      <h2>Weg 1: das Snipping Tool (Windows 11)</h2>
      <p>
        Das Snipping Tool ist der einfachste Weg unter Windows 11. Die Schritte folgen{" "}
        <a href="https://support.microsoft.com/de-de/windows/use-snipping-tool-to-capture-screenshots-00246869-1843-655f-f220-97299b865f6b" {...ext}>
          Microsofts Anleitung zum Snipping Tool
        </a>
        .
      </p>
      <ol>
        <li>
          <strong>Aufnahme starten.</strong> Drücke <Keys>Windows</Keys> + <Keys>Umschalt</Keys> + <Keys>R</Keys>. Oder öffne das Snipping Tool,
          wähle „Aufnehmen“ und dann „Neu“.
        </li>
        <li>
          <strong>Bereich wählen.</strong> Zieh einen Rahmen um den Teil des Bildschirms, den du aufnehmen willst, oder über den ganzen Bildschirm.
        </li>
        <li>
          <strong>Ton einschalten.</strong> In aktuellen Versionen hat die Leiste einen Schalter für dein Mikrofon und einen für den Systemton (den
          Ton, der auf dem Computer läuft). Siehst du sie nicht, aktualisiere das Snipping Tool im Microsoft Store.
        </li>
        <li>
          <strong>Auf Start klicken.</strong> Über die Leiste kannst du pausieren und weitermachen.
        </li>
        <li>
          <strong>Auf Stopp klicken.</strong> Die Aufnahme öffnet sich im Snipping Tool. Dort speicherst oder kopierst du sie oder öffnest sie zum
          Schneiden in Clipchamp.
        </li>
      </ol>
      <p>
        <strong>Speicherort:</strong> Videos &gt; Bildschirmaufnahmen, als MP4, wenn das automatische Speichern eingeschaltet ist. Ist eine
        Aufnahme verschwunden, prüfe in den Einstellungen des Snipping Tools, ob Bildschirmaufnahmen automatisch gespeichert werden. Sonst geht eine
        ungespeicherte Aufnahme beim Schließen des Fensters verloren.
      </p>

      <h2>Weg 2: die Xbox Game Bar (Windows 10 und 11)</h2>
      <p>Trotz des Namens nimmt die Game Bar jede App auf, nicht nur Spiele. Unter Windows 10 ist sie der eingebaute Weg.</p>
      <ol>
        <li>Schalte sie in den Einstellungen ein: Such nach „Xbox Game Bar“ und aktiviere sie.</li>
        <li>Öffne die App, die du aufnehmen willst, zum Beispiel deinen Browser.</li>
        <li>
          Drücke <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>, um die Aufnahme zu starten.
        </li>
        <li>
          Dein Mikrofon schaltest du mit <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys> ein und aus. Die Steuerung öffnest du mit{" "}
          <Keys>Windows</Keys> + <Keys>G</Keys>.
        </li>
        <li>
          Drücke noch einmal <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>, um zu stoppen.
        </li>
      </ol>
      <p>
        <strong>Speicherort:</strong> Videos &gt; Aufzeichnungen, als MP4.
      </p>
      <p>
        <strong>Der Haken:</strong> Die Game Bar nimmt immer nur ein App-Fenster auf, nicht den Desktop oder den Explorer. Um zu zeigen, wie du
        zwischen Apps wechselst, taugt sie nicht.
      </p>

      <h2>Weg 3: PowerPoint (mit Microsoft Office)</h2>
      <p>PowerPoint hat einen eigenen Recorder, der unter Windows 10 und 11 auch den ganzen Bildschirm aufnimmt.</p>
      <ol>
        <li>Öffne PowerPoint und gehe zu Einfügen &gt; Bildschirmaufzeichnung.</li>
        <li>Wähle „Bereich auswählen“ und zieh ihn auf. Mikrofon und Mauszeiger werden standardmäßig mit aufgenommen.</li>
        <li>
          Klicke auf „Aufzeichnen“. Gestoppt wird mit <Keys>Windows</Keys> + <Keys>Umschalt</Keys> + <Keys>Q</Keys>.
        </li>
        <li>Die Aufnahme landet auf deiner Folie. Mit Rechtsklick und „Medien speichern unter“ sicherst du sie als Videodatei.</li>
      </ol>
      <p>
        PowerPoint nimmt dein Mikrofon auf, den Ton vom Computer aber meist nur mit zusätzlichen Soundeinstellungen. Brauchst du Systemton, nimm
        das Snipping Tool.
      </p>

      <h2>Welches Tool passt?</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Windows</th>
            <th scope="col">Nimmt auf</th>
            <th scope="col">Ton</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Snipping Tool</th>
            <td>11</td>
            <td>Beliebiger Bereich oder ganzer Bildschirm</td>
            <td>Mikrofon und Systemton (aktuelle Versionen)</td>
          </tr>
          <tr>
            <th scope="row">Xbox Game Bar</th>
            <td>10 und 11</td>
            <td>Ein App-Fenster, nicht der Desktop</td>
            <td>Systemton, Mikrofon auf Wunsch</td>
          </tr>
          <tr>
            <th scope="row">PowerPoint</th>
            <td>10 und 11, mit Office</td>
            <td>Beliebiger Bereich oder ganzer Bildschirm</td>
            <td>Mikrofon</td>
          </tr>
        </tbody>
      </table>

      <h2>Wenn es nicht klappt</h2>
      <ul>
        <li>
          <strong>Windows + Umschalt + R tut nichts.</strong> Das braucht Windows 11. Aktualisiere Windows und das Snipping Tool. Unter Windows 10
          nimm die Game Bar oder PowerPoint.
        </li>
        <li>
          <strong>Kein Ton.</strong> Prüfe die Schalter für Mikrofon und Systemton vor dem Start, sie werden leicht übersehen. In der Game Bar ist
          das Mikrofon aus, bis du <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys> drückst.
        </li>
        <li>
          <strong>Die Game Bar nimmt nicht auf.</strong> Auf dem Desktop und im Explorer geht es nicht. Klicke zuerst in ein App-Fenster.
        </li>
        <li>
          <strong>Datei nicht gefunden.</strong> Schau unter Videos &gt; Bildschirmaufnahmen (Snipping Tool) oder Videos &gt; Aufzeichnungen (Game
          Bar).
        </li>
      </ul>

      <h2>Wenn jemand das Video sehen soll</h2>
      <p>
        Alle drei Tools liefern eine Datei. Zum Aufheben reicht das, zum Verschicken ist es mühsam: Ein Zehn-Minuten-Video ist für die meisten
        E-Mail-Anhänge zu groß, und Hochladen plus Freigabe dauert oft länger als die Aufnahme.
      </p>
      <p>
        Als Freelancer mit Kunden in Deutschland und ganz Europa habe ich das jeden Tag erlebt: Bei 3,5 bis 4,5 Stunden Zeitverschiebung war ein
        kurzes Video, das der Kunde morgens anschaut, viel einfacher als ein Meeting-Termin, der für beide passt. Deshalb nutzen die meisten, die
        etwas erklären wollen, einen Recorder mit Link. Ich habe dafür <Link href="/de">Showthrough</Link> gebaut:
        eine Chrome-Erweiterung, die unter Windows, auf dem Mac und am Chromebook gleich funktioniert. Sie nimmt Bildschirm, Kamera und Stimme auf,
        lädt hoch, während du sprichst, und kopiert beim Stoppen einen Link. Die Videos liegen in deinem eigenen Cloudflare-Konto, verbunden mit
        einem Klick. Es ist kostenlos, ohne Video- und Zeitlimit, und für Extras wie Kommentare und Teams <Link href={PRICING}>zahlst du einmal</Link>
        . Mehr Wege für andere Geräte stehen in <Link href="/de/blog/bildschirmaufnahme">Bildschirmaufnahme auf jedem Computer</Link>.
      </p>

      <Faqs items={windowsFaqs} />
    </>
  ),
};

/* ---------- Mac ---------- */

const macFaqs = [
  {
    q: "Wie mache ich am Mac eine Bildschirmaufnahme?",
    a: "Drücke Umschalt + Befehl + 5, wähle den ganzen Bildschirm, ein Fenster oder einen Bereich und klicke auf Aufnehmen. Gestoppt wird über die Stopp-Taste in der Menüleiste oder mit Befehl + Control + Esc.",
  },
  {
    q: "Wie nehme ich am Mac den Bildschirm mit Ton auf?",
    a: "Für deine Stimme wählst du unter Optionen ein Mikrofon. Den Ton aus Apps nimmt das eingebaute Werkzeug ab macOS 27 auf, ebenfalls unter Optionen. Bei älteren Versionen helfen OBS Studio, ein virtueller Audiotreiber wie BlackHole oder eine Chrome-Erweiterung, die den Ton des Tabs aufnimmt.",
  },
  {
    q: "Wo landen Bildschirmaufnahmen am Mac?",
    a: "Standardmäßig auf dem Schreibtisch als .mov-Datei mit dem Namen „Bildschirmaufnahme [Datum] um [Uhrzeit]“. Den Ordner änderst du unter Optionen.",
  },
  {
    q: "Warum hat meine Mac-Aufnahme keinen Ton?",
    a: "Meist ist unter Optionen kein Mikrofon ausgewählt, oder du wolltest den Ton einer App aufnehmen, was das eingebaute Werkzeug erst ab macOS 27 kann.",
  },
  {
    q: "Wie beende ich eine Bildschirmaufnahme am Mac?",
    a: "Klicke auf die Stopp-Taste in der Menüleiste oben oder drücke Befehl + Control + Esc.",
  },
];

const mac: PostDe = {
  slug: "bildschirmaufnahme-mac",
  en: "how-to-screen-record-on-mac",
  title: "Bildschirmaufnahme am Mac (mit Ton)",
  metaTitle: "Bildschirmaufnahme am Mac mit Ton: so geht’s",
  description:
    "Bildschirmaufnahme am Mac mit Umschalt + Befehl + 5 oder QuickTime: mit Mikrofon und Ton aus Apps, wo die Datei landet und was hilft, wenn der Ton fehlt.",
  excerpt: "Den Mac-Bildschirm in drei Sekunden aufnehmen, mit dem richtigen Ton, und die Datei danach finden oder als Link teilen.",
  published: "2026-11-29",
  updated: "2026-11-29",
  readingMinutes: 5,
  image: {
    src: "/blog/how-to-screen-record-on-mac.webp",
    alt: "Ein Mac mit der Leiste für Bildschirmaufnahmen am unteren Bildschirmrand",
    width: 1600,
    height: 900,
  },
  faqs: macFaqs,
  Body: () => (
    <>
      <p>
        Jeder Mac hat eine Bildschirmaufnahme eingebaut, und sie startet in drei Sekunden. Knifflig ist nur der Ton: Dein Mikrofon ist schnell
        eingestellt, aber ob der Mac auch den Ton aus Apps aufnimmt, hängt von deiner macOS-Version ab. Hier ist alles, was du brauchst.
      </p>

      <Hero src="/blog/how-to-screen-record-on-mac.webp" alt="Ein Mac mit der Leiste für Bildschirmaufnahmen am unteren Bildschirmrand" />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Drücke <Keys>Umschalt</Keys> + <Keys>Befehl</Keys> + <Keys>5</Keys>, wähle, was du aufnehmen willst,
          such unter „Optionen“ dein Mikrofon aus und klicke auf „Aufnehmen“. Gestoppt wird mit <Keys>Befehl</Keys> + <Keys>Control</Keys> +{" "}
          <Keys>Esc</Keys>. Das Video landet als .mov auf dem Schreibtisch. Ton aus Apps gibt es ab macOS 27. Für einen Link statt einer Datei
          ist <Link href="/de">Showthrough</Link> kostenlos, ohne Video- und Zeitlimit.
        </p>
      </div>

      <p className="text-sm">
        Schritte geprüft am 25. November 2026 mit{" "}
        <a href="https://support.apple.com/de-de/102618" {...ext}>
          Apples Support-Seite
        </a>
        .
      </p>

      <h2>Weg 1: Umschalt + Befehl + 5</h2>
      <p>Der schnellste Weg, ab macOS Mojave.</p>
      <ol>
        <li>
          Drücke <Keys>Umschalt</Keys> + <Keys>Befehl</Keys> + <Keys>5</Keys>. Unten erscheint eine Leiste.
        </li>
        <li>
          Wähle „Gesamten Bildschirm aufnehmen“, „Ausgewähltes Fenster aufnehmen“ (ab macOS Tahoe 26) oder „Ausgewählten Bereich aufnehmen“ und
          zieh bei einem Bereich die Ränder zurecht.
        </li>
        <li>
          Unter „Optionen“ wählst du dein Mikrofon, den Systemton (ab macOS 27), einen Timer, die Anzeige von Mausklicks und den Speicherort.
        </li>
        <li>Klicke auf „Aufnehmen“. Bei einem Fenster klickst du das Fenster an.</li>
        <li>
          Zum Stoppen klickst du auf die Stopp-Taste in der Menüleiste oder drückst <Keys>Befehl</Keys> + <Keys>Control</Keys> +{" "}
          <Keys>Esc</Keys>. In der Ecke erscheint eine Vorschau: Klick darauf, um zu kürzen, oder lass sie, dann landet das Video auf dem
          Schreibtisch.
        </li>
      </ol>

      <h2>Weg 2: QuickTime Player</h2>
      <ol>
        <li>Öffne QuickTime Player aus dem Ordner „Programme“.</li>
        <li>
          Wähle Ablage &gt; Neue Bildschirmaufnahme oder drücke <Keys>Control</Keys> + <Keys>Befehl</Keys> + <Keys>N</Keys>.
        </li>
        <li>
          In aktuellen macOS-Versionen öffnet sich dieselbe Leiste wie bei Weg 1. In älteren Versionen wählst du über den Pfeil neben der
          Aufnahmetaste dein Mikrofon und startest dann.
        </li>
        <li>Nach dem Stoppen öffnet sich die Aufnahme in QuickTime, wo du sie vor dem Speichern kürzen kannst.</li>
      </ol>

      <h2>Ton aus Apps aufnehmen (Systemton)</h2>
      <p>
        Deine Stimme ist einfach: Mikrofon unter „Optionen“ wählen. Den Ton, den dein Mac abspielt, etwa ein Video, einen Browser-Tab oder einen
        Call, nimmst du je nach Version so auf:
      </p>
      <ul>
        <li>
          <strong>macOS 27 oder neuer:</strong> In der Leiste von <Keys>Umschalt</Keys> + <Keys>Befehl</Keys> + <Keys>5</Keys> unter „Optionen“
          den Systemton einschalten. Er lässt sich zusammen mit dem Mikrofon aufnehmen.
        </li>
        <li>
          <strong>Ältere Versionen:</strong> Die eingebauten Werkzeuge nehmen nur das Mikrofon auf. Du hast drei Möglichkeiten:
          <ul>
            <li>
              <strong>OBS Studio:</strong> kostenlos und nimmt in aktuellen macOS-Versionen den Ton aus Apps auf, braucht aber etwas Einrichtung.
            </li>
            <li>
              <strong>BlackHole:</strong> ein kostenloser virtueller Audiotreiber, der den Ton deines Macs in die Aufnahme leitet. Er wird im
              Programm „Audio-MIDI-Setup“ eingerichtet.
            </li>
            <li>
              <strong>Eine Chrome-Erweiterung mit Tab-Ton:</strong> Läuft der Ton in einem Browser-Tab, nimmt ein Recorder wie Showthrough den
              Ton des Tabs und deine Stimme ohne weitere Einrichtung auf.
            </li>
          </ul>
        </li>
      </ul>

      <h2>Welcher Weg passt?</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Weg</th>
            <th scope="col">Kosten</th>
            <th scope="col">Ton aus Apps</th>
            <th scope="col">Ergebnis</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Umschalt + Befehl + 5</th>
            <td>Kostenlos</td>
            <td>Ab macOS 27</td>
            <td>Eine .mov-Datei</td>
          </tr>
          <tr>
            <th scope="row">QuickTime Player</th>
            <td>Kostenlos</td>
            <td>Nur Mikrofon</td>
            <td>Eine .mov-Datei, leicht zu kürzen</td>
          </tr>
          <tr>
            <th scope="row">OBS Studio</th>
            <td>Kostenlos</td>
            <td>Ja</td>
            <td>Eine Datei, mit voller Kontrolle</td>
          </tr>
          <tr>
            <th scope="row">Showthrough (Chrome)</th>
            <td>Kostenlos, ohne Limits</td>
            <td>Tab-Ton</td>
            <td>Ein Link, sobald du stoppst</td>
          </tr>
        </tbody>
      </table>

      <h2>Wenn es nicht klappt</h2>
      <ul>
        <li>
          <strong>Kein Ton:</strong> Prüfe unter „Optionen“, ob ein Mikrofon gewählt ist. Für Ton aus Apps prüfe deine macOS-Version (oben).
        </li>
        <li>
          <strong>Eine App fragt nach Erlaubnis oder nimmt nur Schwarz auf:</strong> Öffne Systemeinstellungen &gt; Datenschutz &amp; Sicherheit
          &gt; Bildschirm- &amp; Systemaudioaufnahme und erlaube die App.
        </li>
        <li>
          <strong>Ein Fenster bleibt schwarz:</strong> Manche Apps, etwa die Apple TV App, lassen keine Aufnahme ihrer Fenster zu.
        </li>
        <li>
          <strong>Datei nicht gefunden:</strong> Schau auf dem Schreibtisch nach „Bildschirmaufnahme [Datum] um [Uhrzeit].mov“ oder unter Optionen
          nach dem Speicherort.
        </li>
        <li>
          <strong>Die Datei ist zu groß zum Verschicken:</strong> Nimm einen kleineren Bereich auf oder schick einen Link statt einer Datei.
        </li>
      </ul>

      <h2>Verschicken? Lieber einen Link als eine Datei</h2>
      <p>
        Ein paar Minuten Bildschirmaufnahme am Mac sind schnell mehrere hundert Megabyte groß, zu viel für die meisten E-Mails. Wenn du einem
        Kunden oder deinem Team etwas zeigen willst, spart dir ein Recorder mit Link das Hochladen.
      </p>
      <p>
        So habe ich als Freelancer mit meinen Kunden in Deutschland und Europa gearbeitet: Statt über 3,5 bis 4,5 Stunden Zeitverschiebung hinweg
        einen Meeting-Termin zu suchen, habe ich ein Video aufgenommen und den Link geschickt. Der Kunde hat es angeschaut, wann es ihm passte.
      </p>
      <p>
        <Link href="/de">Showthrough</Link> ist der, den ich gebaut habe: eine Chrome-Erweiterung, die Bildschirm, Fenster oder Tab mit Kamera und
        Stimme aufnimmt und beim Stoppen einen Link kopiert. Es gibt kein Video- und kein Zeitlimit, Zuschauer schauen im Browser, und es ist
        kostenlos. Für Extras wie den Editor und KI-Untertitel <Link href={PRICING}>zahlst du einmal</Link>. Für aufwendig geschnittene Demos sind
        die eingebauten Werkzeuge plus ein Schnittprogramm besser. Weitere Programme findest du in{" "}
        <Link href="/de/blog/bildschirmaufnahme-programme">die besten Programme für Bildschirmaufnahmen</Link>.
      </p>

      <Faqs items={macFaqs} />
    </>
  ),
};

/* ---------- Programme ---------- */

const programmeFaqs = [
  {
    q: "Welches Programm ist das beste für Bildschirmaufnahmen?",
    a: "Das hängt davon ab, was nach der Aufnahme passiert. Zum Verschicken an Kunden oder ein Team eignen sich Showthrough oder Loom, für kostenlose volle Kontrolle OBS Studio, für geschnittene Tutorials Camtasia und für schöne Demos am Mac Screen Studio.",
  },
  {
    q: "Welche Bildschirmaufnahme-Programme sind kostenlos?",
    a: "OBS Studio und die eingebauten Tools von Windows, Mac und Chromebook sind komplett kostenlos. Showthrough ist kostenlos ohne Video- und Zeitlimit. Loom, ScreenPal und Screencastify haben kostenlose Pläne mit Limits.",
  },
  {
    q: "Gibt es ein kostenloses Programm ohne Wasserzeichen?",
    a: "Ja: OBS Studio, die eingebauten Tools deines Computers und Showthrough setzen kein Wasserzeichen. Die kostenlosen Pläne von ScreenPal und Screencastify tun es.",
  },
  {
    q: "Kann ich in Chrome den Bildschirm aufnehmen?",
    a: "Ja, mit einer Erweiterung wie Showthrough, Loom oder Screencastify. Sie funktionieren unter Windows, auf dem Mac und am Chromebook gleich.",
  },
  {
    q: "Was ist mit Datenschutz bei Bildschirmaufnahmen?",
    a: "Bei den meisten Diensten liegen deine Videos auf den Servern des Anbieters. Bei Showthrough liegen sie in deinem eigenen Cloudflare-Konto, bei OBS und den eingebauten Tools als Datei auf deinem Computer.",
  },
];

const programme: PostDe = {
  slug: "bildschirmaufnahme-programme",
  en: "best-screen-recorders",
  title: "Die besten Programme für Bildschirmaufnahmen (auch kostenlos)",
  metaTitle: "Bildschirmaufnahme-Programme: die 10 besten 2026",
  description:
    "Die 10 besten Programme für Bildschirmaufnahmen 2026 im Vergleich: kostenlose und bezahlte, für Windows, Mac und Chrome, mit Preisen und wofür sie sich eignen.",
  excerpt: "Zehn Bildschirmaufnahme-Programme im Vergleich, mit Preisen und der Frage, welches zu dem passt, was du aufnimmst.",
  published: "2026-11-29",
  updated: "2026-11-29",
  readingMinutes: 8,
  image: {
    src: "/blog/best-screen-recorders.webp",
    alt: "Mehrere App-Fenster mit Aufnahmeknöpfen nebeneinander, als Vergleich von Bildschirmaufnahme-Programmen",
    width: 1600,
    height: 900,
  },
  faqs: programmeFaqs,
  Body: () => (
    <>
      <p>
        Welches Programm für Bildschirmaufnahmen das beste ist, hängt davon ab, was nach dem Stoppen passiert. Schickst du das Video jemandem,
        willst du einen Link. Schneidest du ein Tutorial, brauchst du einen Editor. Machst du ein Launch-Video, soll es schick aussehen. Hier sind
        die zehn, die sich 2026 lohnen, was sie kosten und wofür sie passen.
      </p>

      <Hero
        src="/blog/best-screen-recorders.webp"
        alt="Mehrere App-Fenster mit Aufnahmeknöpfen nebeneinander, als Vergleich von Bildschirmaufnahme-Programmen"
      />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Für Updates an Kunden oder ein Team: Showthrough (kostenlos, ohne Limits) oder Loom (monatlich). Kostenlos
          mit voller Kontrolle: OBS Studio. Für geschnittene Tutorials: Camtasia. Für schöne Demos am Mac: Screen Studio. Für eine schnelle
          Aufnahme, die du behältst: das Tool, das schon in deinem Computer steckt.
        </p>
      </div>

      <p className="text-sm">
        Showthrough ist von uns. Es steht auf der Liste, mit seinen Schwächen, wie alle anderen. Preise geprüft am 26. November 2026 auf den
        Websites der Anbieter, in US-Dollar.
      </p>

      <h2>Die zehn im Überblick</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Programm</th>
            <th scope="col">Läuft auf</th>
            <th scope="col">Preis</th>
            <th scope="col">Am besten für</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Showthrough</th>
            <td>Chrome (Windows, Mac, Chromebook)</td>
            <td>Kostenlos, ohne Limits</td>
            <td>Updates an Kunden und Teams</td>
          </tr>
          <tr>
            <th scope="row">Loom</th>
            <td>Chrome, Windows, Mac, Handy</td>
            <td>Kostenloser Plan; 18 $ pro Person und Monat</td>
            <td>Teams, die schon Loom nutzen</td>
          </tr>
          <tr>
            <th scope="row">OBS Studio</th>
            <td>Windows, Mac, Linux</td>
            <td>Kostenlos</td>
            <td>Kostenlos mit voller Kontrolle</td>
          </tr>
          <tr>
            <th scope="row">Camtasia</th>
            <td>Windows, Mac</td>
            <td>Ab 179,88 $ im Jahr ohne Wasserzeichen</td>
            <td>Geschnittene Tutorials und Schulungen</td>
          </tr>
          <tr>
            <th scope="row">Screen Studio</th>
            <td>Mac</td>
            <td>9 $ im Monat bei jährlicher Zahlung, sonst 29 $</td>
            <td>Schöne Produkt-Demos</td>
          </tr>
          <tr>
            <th scope="row">CleanShot X</th>
            <td>Mac</td>
            <td>35 $ einmalig, 1 Jahr Updates</td>
            <td>Screenshots und kurze Clips</td>
          </tr>
          <tr>
            <th scope="row">ScreenPal</th>
            <td>Windows, Mac, Chrome</td>
            <td>Kostenloser Plan; bezahlt ab wenigen Dollar im Monat</td>
            <td>Einfacher Schnitt mit kleinem Budget</td>
          </tr>
          <tr>
            <th scope="row">Screencastify</th>
            <td>Chrome</td>
            <td>Kostenloser Plan; bezahlt ab 7 $ im Monat</td>
            <td>Schulen und Lehrkräfte</td>
          </tr>
          <tr>
            <th scope="row">Cap</th>
            <td>Windows, Mac</td>
            <td>Kostenlos für private Nutzung; Pro ab 8,16 $ im Monat</td>
            <td>Open Source, ähnlich wie Loom</td>
          </tr>
          <tr>
            <th scope="row">Eingebaute Tools</th>
            <td>Windows, Mac, Chromebook</td>
            <td>Kostenlos</td>
            <td>Schnelle Aufnahmen, die du behältst</td>
          </tr>
        </tbody>
      </table>

      <h2>1. Showthrough: ein Link, sobald du stoppst</h2>
      <p>
        Showthrough ist eine Chrome-Erweiterung und läuft deshalb unter Windows, auf dem Mac und am Chromebook. Es nimmt Bildschirm, Tab oder
        Fenster mit Kamera, Stimme und Tab-Ton auf, lädt hoch, während du sprichst, und kopiert beim Stoppen einen Link. Es gibt kein Video- und
        kein Zeitlimit, Zuschauer brauchen kein Konto, und die Videos liegen in deinem eigenen Cloudflare-Konto, eingerichtet mit einem Klick. Für
        datenschutzbewusste Teams ist das ein Vorteil: Die Aufnahmen liegen nie auf unseren Servern.
      </p>
      <p>
        <strong>Der Haken:</strong> Du brauchst ein kostenloses Cloudflare-Konto, und Kommentare und Teams gibt es im bezahlten Plan, für den du{" "}
        <Link href={PRICING}>einmal zahlst</Link> statt jeden Monat. Dort sind auch ein Editor, KI-Untertitel und Zusammenfassungen
        dabei. Wir haben es gebaut.
      </p>

      <h2>2. Loom: das bekannteste Tool für Video-Nachrichten</h2>
      <p>
        Loom nimmt per Chrome-Erweiterung, Desktop-App oder Handy auf, gibt dir einen Link, und Zuschauer können kommentieren und reagieren. Durch
        Integrationen wie Slack antworten Teams einander leicht.
      </p>
      <p>
        <strong>Der Haken:</strong> Der kostenlose Plan endet bei 25 Videos und 5 Minuten pro Aufnahme, bezahlte Pläne kosten 18 $ pro Person und
        Monat. Mehr dazu in <Link href="/de/blog/loom-kosten">Loom Kosten 2026</Link>.
      </p>

      <h2>3. OBS Studio: der stärkste kostenlose Recorder</h2>
      <p>
        OBS Studio ist kostenlos und Open Source für Windows, Mac und Linux. Du baust Szenen aus Bildschirm, Kamera, Bildern und mehreren
        Tonquellen, nimmst in hoher Qualität ohne Wasserzeichen und Zeitlimit auf und kannst sogar live streamen.
      </p>
      <p>
        <strong>Der Haken:</strong> Es braucht echte Einrichtung, und am Ende hast du eine Datei; das Teilen liegt bei dir.
      </p>

      <h2>4. Camtasia: aufnehmen und schneiden in einem</h2>
      <p>
        Camtasia ist Recorder und vollwertiger Editor zugleich, beliebt für Tutorials, Kurse und Schulungsvideos. Schnitt, Hinweise, Zoom,
        Untertitel und Musik machst du in derselben App.
      </p>
      <p>
        <strong>Der Haken:</strong> Es ist ein Jahresabo. Der Starter-Plan für 39 $ setzt im Editor ein Wasserzeichen; saubere Exporte gibt es ab
        Essentials für 179,88 $ im Jahr.
      </p>

      <h2>5. Screen Studio: die schönsten Demos (Mac)</h2>
      <p>
        Screen Studio zoomt automatisch auf deine Klicks, glättet den Mauszeiger und fügt Hintergründe hinzu, sodass eine einfache Aufnahme wie
        geschnitten aussieht. Viele Launch-Videos entstehen damit.
      </p>
      <p>
        <strong>Der Haken:</strong> nur für Mac und ein Abo, 9 $ im Monat bei jährlicher Zahlung oder 29 $ monatlich. Für ein schnelles Update ist
        es zu viel.
      </p>

      <h2>6. CleanShot X: Screenshots und kurze Clips (Mac)</h2>
      <p>
        CleanShot X ersetzt das Screenshot-Werkzeug des Macs, mit Scroll-Aufnahmen, Anmerkungen, Texterkennung und Bildschirmaufnahme als Video
        oder GIF. Es kostet 35 $ einmalig mit einem Jahr Updates.
      </p>
      <p>
        <strong>Der Haken:</strong> Es ist vor allem für Screenshots gemacht. Für lange Aufnahmen mit Kamera passt ein reiner Video-Recorder besser.
      </p>

      <h2>7. ScreenPal: einfacher Schnitt für wenig Geld</h2>
      <p>
        ScreenPal, früher Screencast-O-Matic, bietet Recorder, einfachen Editor und Video-Hosting für Windows, Mac und Chrome. Bezahlte Pläne
        kosten nur ein paar Dollar im Monat.
      </p>
      <p>
        <strong>Der Haken:</strong> Der kostenlose Plan begrenzt Aufnahmen auf 15 Minuten und setzt ein Wasserzeichen.
      </p>

      <h2>8. Screencastify: gemacht für Schulen</h2>
      <p>
        Screencastify nutzen viele Schulen, mit Quizzen, Aufgaben und Notenübertragung in den bezahlten Plänen. Kostenlos gibt es 10 Videos mit
        bis zu 30 Minuten.
      </p>
      <p>
        <strong>Der Haken:</strong> Kostenlose Videos tragen ein Wasserzeichen, und es läuft nur in Chrome.
      </p>

      <h2>9. Cap: Open Source, ähnlich wie Loom</h2>
      <p>
        Cap ist ein Open-Source-Recorder für Mac und Windows mit Editor und Links zum Teilen. Der kostenlose Plan ist für private Nutzung, mit
        lokaler Aufnahme ohne Zeitlimit.
      </p>
      <p>
        <strong>Der Haken:</strong> Kostenlose Links enden bei 5 Minuten, und gewerbliche Nutzung braucht Cap Pro für 12 $ pro Person und Monat
        oder 8,16 $ bei jährlicher Zahlung.
      </p>

      <h2>10. Die Tools, die schon in deinem Computer stecken</h2>
      <p>Jeder Computer nimmt seinen Bildschirm kostenlos und ohne Wasserzeichen auf:</p>
      <ul>
        <li>
          <strong>Windows:</strong> Snipping Tool und Xbox Game Bar. Siehe{" "}
          <Link href="/de/blog/bildschirmaufnahme-windows">Bildschirmaufnahme unter Windows</Link>.
        </li>
        <li>
          <strong>Mac:</strong> Umschalt + Befehl + 5 und QuickTime Player. Siehe <Link href="/de/blog/bildschirmaufnahme-mac">Bildschirmaufnahme am Mac</Link>.
        </li>
        <li>
          <strong>Chromebook:</strong> die Bildschirmaufnahme mit Umschalt + Strg + Fenster anzeigen. Siehe{" "}
          <Link href="/de/blog/bildschirmaufnahme">Bildschirmaufnahme auf jedem Computer</Link>.
        </li>
      </ul>
      <p>
        <strong>Der Haken:</strong> Sie speichern eine Datei, ohne Link und mit wenig oder gar keinem Schnitt.
      </p>

      <h2>Welches Programm für wen?</h2>
      <ul>
        <li>
          <strong>Freelancer und Agenturen mit Kunden-Updates:</strong> Showthrough oder Loom. Kunden bekommen einen Link und schauen, ohne etwas zu
          installieren. Ich habe so jahrelang mit Kunden in Deutschland und Europa gearbeitet: Bei mehreren Stunden Zeitverschiebung ersetzt ein
          kurzes Video viele Meetings.
        </li>
        <li>
          <strong>Remote-Teams:</strong> Loom, wenn das ganze Team per Video und Kommentar antwortet. Showthrough, wenn du nicht jeden Monat pro
          Person zahlen willst: Es ist kostenlos, und der bezahlte Plan ist eine einmalige Zahlung.
        </li>
        <li>
          <strong>Tutorials, Kurse und YouTube:</strong> Camtasia zum Aufnehmen und Schneiden in einem, oder OBS kostenlos.
        </li>
        <li>
          <strong>Produkt-Demos und Launch-Videos:</strong> Screen Studio am Mac.
        </li>
        <li>
          <strong>Schulen:</strong> Screencastify.
        </li>
        <li>
          <strong>Kostenlos aufnehmen:</strong> Showthrough für einen Link ohne Limits, oder OBS bzw. das eingebaute Tool für eine Datei.
        </li>
      </ul>

      <h2>So wählst du</h2>
      <ol>
        <li>
          <strong>Was passiert nach dem Stoppen?</strong> Zum Verschicken willst du einen Link, zum Behalten oder Schneiden reicht eine Datei.
        </li>
        <li>
          <strong>Wie poliert muss es sein?</strong> Ein schnelles Update braucht keinen Editor, ein Kurs oder Launch-Video schon.
        </li>
        <li>
          <strong>Wie oft nimmst du auf?</strong> Kostenlose Pläne mit Video- oder Längenlimit sind bei täglicher Nutzung schnell aufgebraucht.
        </li>
        <li>
          <strong>Monatlich oder einmal?</strong> Monatliche Preise pro Person summieren sich in Teams. Manche Tools sind kostenlos ohne Limits,
          andere kosten einmal.
        </li>
      </ol>

      <Faqs items={programmeFaqs} />
    </>
  ),
};

/* ---------- Loom Kosten ---------- */

const loomKostenFaqs = [
  {
    q: "Was kostet Loom im Monat?",
    a: "Loom Business kostet 18 US-Dollar pro Person und Monat, Business + AI 24 US-Dollar. Der Starter-Plan ist kostenlos, Enterprise gibt es auf Anfrage.",
  },
  {
    q: "Ist Loom kostenlos?",
    a: "Der Starter-Plan ist kostenlos, erlaubt aber nur 25 Videos pro Person und 5 Minuten pro Bildschirmaufnahme, in bis zu 720p. Ohne diese Grenzen brauchst du einen bezahlten Plan.",
  },
  {
    q: "Ist Loom bei jährlicher Zahlung günstiger?",
    a: "Ja. Laut Loom sparst du jährlich bis zu 17 %. Business kostet dann etwa 15 US-Dollar pro Person und Monat, also 180 US-Dollar im Jahr.",
  },
  {
    q: "Was kostet Loom für ein Team?",
    a: "Mit Business und monatlicher Zahlung zahlt ein Team aus 5 Personen 1.080 US-Dollar im Jahr, ein Team aus 10 Personen 2.160 US-Dollar.",
  },
  {
    q: "Gibt es eine kostenlose Alternative zu Loom ohne Limits?",
    a: "Ja. Showthrough ist kostenlos, ohne Video- und Zeitlimit, und speichert die Videos in deinem eigenen Cloudflare-Konto. Für Kommentare und Teams zahlst du einmal statt jeden Monat.",
  },
];

const loomKosten: PostDe = {
  slug: "loom-kosten",
  en: "loom-pricing",
  title: "Loom Kosten 2026: Preise, Limits und die kostenlose Version erklärt",
  metaTitle: "Loom Kosten 2026: Preise und kostenlose Version",
  description:
    "Was kostet Loom 2026? Alle Pläne mit Preisen pro Person, die Limits der kostenlosen Version, was ein Team im Jahr zahlt und wie es günstiger geht.",
  excerpt: "Was Loom wirklich kostet: die vier Pläne, die Grenzen des kostenlosen Plans und die Rechnung für ein ganzes Team.",
  published: "2026-11-29",
  updated: "2026-11-29",
  readingMinutes: 6,
  image: {
    src: "/blog/loom-pricing.webp",
    alt: "Die Loom-Preise im Überblick: Starter für 0 $, Business für 18 $ pro Person und Monat, Enterprise auf Anfrage",
    width: 1600,
    height: 900,
  },
  faqs: loomKostenFaqs,
  Body: () => (
    <>
      <p>
        Loom hat vier Pläne: den kostenlosen Starter-Plan, Business, Business + AI und Enterprise. Die bezahlten Pläne kosten pro Person und jeden
        Monat. Der Preis auf der Preisseite ist also nur der Anfang dessen, was ein Team zahlt. Hier siehst du, was jeder Plan kostet, was der
        kostenlose Plan nicht kann und was ein Team im Jahr wirklich ausgibt.
      </p>

      <Hero
        src="/blog/loom-pricing.webp"
        alt="Die Loom-Preise im Überblick: Starter für 0 $, Business für 18 $ pro Person und Monat, Enterprise auf Anfrage"
      />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Starter ist kostenlos, mit 25 Videos pro Person und 5 Minuten pro Bildschirmaufnahme. Business kostet{" "}
          <strong>18 $ pro Person und Monat</strong> und hebt diese Grenzen auf. Business + AI kostet <strong>24 $ pro Person und Monat</strong>{" "}
          und bringt die KI-Funktionen. Enterprise gibt es auf Anfrage. Jährlich zahlen spart bis zu 17 %. Willst du gar nicht zahlen, ist{" "}
          <Link href="/de">Showthrough</Link> kostenlos, ohne Video- und Zeitlimit.
        </p>
      </div>

      <p className="text-sm">
        Preise geprüft am 19. November 2026 auf{" "}
        <a href="https://www.loom.com/pricing" target="_blank" rel="noopener noreferrer nofollow">
          Looms Preisseite
        </a>
        , in US-Dollar, ohne Steuern. Loom rechnet in Dollar ab. Preise ändern sich, prüfe sie vor dem Kauf.
      </p>

      <h2>Die Loom-Pläne im Überblick</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Plan</th>
            <th scope="col">Monatlich</th>
            <th scope="col">Jährlich</th>
            <th scope="col">Passt für</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Starter</th>
            <td>Kostenlos</td>
            <td>Kostenlos</td>
            <td>Loom ausprobieren, ein paar kurze Videos im Monat</td>
          </tr>
          <tr>
            <th scope="row">Business</th>
            <td>18 $ pro Person</td>
            <td>Etwa 15 $ pro Person (180 $ im Jahr)</td>
            <td>Teams, die oft und länger aufnehmen</td>
          </tr>
          <tr>
            <th scope="row">Business + AI</th>
            <td>24 $ pro Person</td>
            <td>Etwa 20 $ pro Person (240 $ im Jahr)</td>
            <td>Teams, die KI-Titel, Zusammenfassungen und Schnitt wollen</td>
          </tr>
          <tr>
            <th scope="row">Enterprise</th>
            <td colSpan={2}>Auf Anfrage</td>
            <td>Große Firmen mit SSO und Admin-Kontrollen</td>
          </tr>
        </tbody>
      </table>
      <p>
        Loom schreibt, dass jährliches Zahlen bis zu 17 % spart, nennt den Jahrespreis aber nicht. Die Jahreswerte oben sind die, die
        Preis-Tracker angeben; sie passen zu 17 % Rabatt.
      </p>

      <h2>Ist Loom kostenlos? Was der Starter-Plan kann</h2>
      <p>Starter ist ein echtes Produkt, kein reiner Test, aber die Grenzen sind eng, wenn du täglich aufnimmst:</p>
      <ul>
        <li>
          <strong>25 Videos pro Person.</strong> Danach löschst du alte Videos oder steigst um.
        </li>
        <li>
          <strong>5 Minuten pro Bildschirmaufnahme.</strong> Meeting-Aufnahmen sind nicht begrenzt, Bildschirmaufnahmen schon.
        </li>
        <li>
          <strong>Bis zu 720p.</strong> 4K gibt es nur bezahlt.
        </li>
        <li>
          <strong>Kein Download.</strong> Im kostenlosen Plan kann niemand seine Videos herunterladen, siehe{" "}
          <Link href="/de/blog/loom-videos-herunterladen">Loom-Videos herunterladen</Link>.
        </li>
      </ul>
      <p>
        Dafür hat Starter Transkripte, Kommentare und Emoji-Reaktionen, Zuschauer-Statistiken, Ordner und Integrationen wie Slack, Jira und
        GitHub. Passwortschutz, eigenes Branding und KI-Funktionen fehlen.
      </p>
      <p>
        Als ich als Freelancer gearbeitet habe, reichte der kostenlose Plan, um Loom zu verstehen, aber nicht, um damit zu arbeiten. Fünf Minuten
        sind zu kurz, um einem Kunden eine Website-Übergabe zu zeigen, und 25 Videos sind schnell weg, wenn Kunden täglich Updates wollen.
      </p>
      <p>
        Viele meiner Kunden saßen in Deutschland und im übrigen Europa, ich in Delhi, 3,5 bis 4,5 Stunden voraus. Statt für jede Frage ein
        Zeitfenster zu suchen, das für beide passt, habe ich Loom-Videos geschickt: Der Kunde schaute sie an, wenn sein Tag anfing, und antwortete,
        wann es ihm passte. Genau deshalb war Loom für mich unverzichtbar, und genau deshalb tat die monatliche Rechnung weh.
      </p>

      <h2>Business oder Business + AI: was die 6 $ mehr bringen</h2>
      <p>
        <strong>Business (18 $)</strong> hebt die Starter-Grenzen auf: unbegrenzt viele Videos, unbegrenzte Länge und 4K. Dazu kommen Upload und
        Download, Passwortschutz, dein eigenes Logo statt Looms Branding und genauere Statistiken.
      </p>
      <p>
        <strong>Business + AI (24 $)</strong> bringt Loom AI: automatische Titel, Zusammenfassungen und Kapitel, das Entfernen von Füllwörtern und
        Pausen, Schnitt über das Transkript und Meeting-Notizen. Du kannst es 14 Tage kostenlos testen.
      </p>
      <p>
        Die KI lohnt sich, wenn Videos später durchsucht werden, etwa Schulungen oder Produkt-Doku. Für schnelle Updates, die einmal angeschaut
        werden, reicht meist Business.
      </p>

      <h2>Was Loom ein Team wirklich kostet</h2>
      <p>Weil Loom pro Person abrechnet, wächst die Rechnung mit jeder Person, die aufnimmt. Ein Jahr Business kostet:</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Personen, die aufnehmen</th>
            <th scope="col">Business, monatlich</th>
            <th scope="col">Business, jährlich</th>
            <th scope="col">Business + AI, monatlich</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">1</th>
            <td>216 $ im Jahr</td>
            <td>180 $ im Jahr</td>
            <td>288 $ im Jahr</td>
          </tr>
          <tr>
            <th scope="row">3</th>
            <td>648 $ im Jahr</td>
            <td>540 $ im Jahr</td>
            <td>864 $ im Jahr</td>
          </tr>
          <tr>
            <th scope="row">5</th>
            <td>1.080 $ im Jahr</td>
            <td>900 $ im Jahr</td>
            <td>1.440 $ im Jahr</td>
          </tr>
          <tr>
            <th scope="row">10</th>
            <td>2.160 $ im Jahr</td>
            <td>1.800 $ im Jahr</td>
            <td>2.880 $ im Jahr</td>
          </tr>
        </tbody>
      </table>
      <p>
        Mein eigenes Team aus 5 Personen war auf Business mit monatlicher Zahlung: 90 $ im Monat, 1.080 $ im Jahr, nur um Kunden
        Bildschirmaufnahmen zu schicken. Diese Rechnung war der Grund, etwas anderes zu bauen.
      </p>

      <h2>So zahlst du weniger für Loom</h2>
      <ul>
        <li>
          <strong>Jährlich zahlen,</strong> wenn du sicher bleibst. Das spart bis zu 17 %, bindet dich aber für ein Jahr an jeden Platz.
        </li>
        <li>
          <strong>Nur für Personen zahlen, die aufnehmen.</strong> Wer nur zuschaut, braucht keinen bezahlten Platz.
        </li>
        <li>
          <strong>Den KI-Plan weglassen,</strong> wenn du Zusammenfassungen und Kapitel nicht nutzt. Er kostet 6 $ mehr pro Person und Monat.
        </li>
        <li>
          <strong>Bei Starter bleiben,</strong> wenn dir 25 Videos und 5 Minuten reichen.
        </li>
      </ul>

      <h2>Günstigere Wege, Bildschirmaufnahmen zu verschicken</h2>
      <p>
        Wenn dich der Preis pro Person stört: Es gibt Tools, die anders abrechnen. Manche sind kostenlos ohne Limits, Open-Source-Recorder sind
        kostenlos, wenn du sie selbst hostest, und andere kosten einmal statt jeden Monat.
      </p>
      <p>
        Deshalb habe ich <Link href="/de">Showthrough</Link> gebaut. Es ist eine Chrome-Erweiterung, die Bildschirm, Kamera und Stimme aufnimmt und
        beim Stoppen einen Link kopiert. Es gibt kein Video- und kein Zeitlimit, die Videos liegen in deinem eigenen Cloudflare-Konto, und es ist
        kostenlos. Für Extras wie Kommentare und dein Team <Link href={PRICING}>zahlst du einmal</Link>, statt jeden Monat pro Person. Im
        bezahlten Plan schreibt die KI auch Untertitel, Titel, Zusammenfassungen und Kapitel. Für polierte Demos gibt es eine <Link href="/mac">Mac-App</Link>;
        eine App für Windows oder das Handy fehlt noch.
      </p>

      <Faqs items={loomKostenFaqs} />
    </>
  ),
};

/* ---------- Loom-Videos herunterladen ---------- */

const loomDownloadFaqs = [
  {
    q: "Wie lade ich ein Loom-Video herunter?",
    a: "Öffne das Video in deiner Loom-Bibliothek, öffne das Menü über dem Video und wähle Download. Du bekommst eine MP4-Datei. Das geht für Admins und Creators in Business und Business + AI.",
  },
  {
    q: "Kann ich Loom-Videos im kostenlosen Plan herunterladen?",
    a: "Nein. Im kostenlosen Starter-Plan kann niemand Videos herunterladen, auch nicht die Person, die sie aufgenommen hat.",
  },
  {
    q: "Warum fehlt der Download-Button bei Loom?",
    a: "Meist bist du im kostenlosen Plan oder hast die Rolle Creator Lite oder Viewer. Andere Gründe: Das Video wird noch verarbeitet, es nutzt Variables, es ist eine fremde Meeting-Aufnahme, es ist größer als 20 GB, oder dein Enterprise-Admin hat Downloads abgeschaltet.",
  },
  {
    q: "Kann ich alle Loom-Videos auf einmal herunterladen?",
    a: "Nicht direkt in Loom. Ein Massen-Download ist noch ein offener Funktionswunsch, also lädst du Videos einzeln herunter.",
  },
  {
    q: "Sind Loom-Downloader von Drittanbietern sicher?",
    a: "Vorsicht: Die meisten funktionieren nur bei öffentlichen Videos, und manche wollen dein Loom-Passwort oder deine Browser-Cookies. Das ist voller Zugriff auf dein Konto; gib es keinem Tool, dem du nicht vertraust.",
  },
];

const loomDownload: PostDe = {
  slug: "loom-videos-herunterladen",
  en: "download-loom-videos",
  title: "Loom-Videos herunterladen: so geht’s (und warum der Button fehlt)",
  metaTitle: "Loom-Videos herunterladen: so geht’s",
  description:
    "Loom-Videos als MP4 herunterladen: die Schritte, wer laut Plan und Rolle herunterladen darf, warum der Download-Button fehlt und ob alle Videos auf einmal gehen.",
  excerpt: "Wie du Loom-Videos als MP4 speicherst, wer das darf, warum der Button oft fehlt und was mit deiner ganzen Bibliothek geht.",
  published: "2026-11-29",
  updated: "2026-11-29",
  readingMinutes: 5,
  image: {
    src: "/blog/download-loom-videos.webp",
    alt: "Ein Video mit einem Download-Pfeil, der zu einer MP4-Datei führt",
    width: 1600,
    height: 900,
  },
  faqs: loomDownloadFaqs,
  Body: () => (
    <>
      <p>
        Loom lässt dich Videos als MP4 herunterladen, aber nur in bestimmten Plänen und Rollen. Deshalb suchen so viele nach dem Download-Button
        und finden ihn nicht. Hier stehen die Schritte, wer herunterladen darf, warum der Button fehlt und was du mit deiner ganzen Bibliothek
        machen kannst.
      </p>

      <Hero src="/blog/download-loom-videos.webp" alt="Ein Video mit einem Download-Pfeil, der zu einer MP4-Datei führt" />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Öffne das Video in deiner Loom-Bibliothek, öffne das Menü über dem Video und wähle „Download“. Du
          bekommst eine MP4-Datei. Das geht für Admins und Creators in Business und Business + AI, für Admins in Education und für Admins und
          Mitglieder in Enterprise. Im kostenlosen Starter-Plan kann niemand herunterladen. Bei <Link href="/de">Showthrough</Link> kannst du
          jedes Video kostenlos als MP4 herunterladen.
        </p>
      </div>

      <p className="text-sm">
        Geprüft am 22. November 2026 mit{" "}
        <a href="https://support.loom.com/hc/en-us/articles/360002241197" target="_blank" rel="noopener noreferrer nofollow">
          Looms Hilfeseite
        </a>{" "}
        (Englisch). Looms Oberfläche ist auf Englisch, deshalb stehen die Menünamen unten so, wie du sie siehst.
      </p>

      <h2>So lädst du dein eigenes Loom-Video herunter</h2>
      <ol>
        <li>Öffne deine Bibliothek unter loom.com/my-videos und wähle das Video aus.</li>
        <li>Öffne das Menü über dem Video.</li>
        <li>
          Wähle <strong>Download</strong>. Das Video wird als MP4 auf deinem Computer gespeichert.
        </li>
      </ol>
      <p>
        Siehst du die Meldung „Polishing pixels“, ist die Datei noch nicht fertig. Lange Videos brauchen Zeit; Loom empfiehlt, bis zu 30 Minuten zu
        warten.
      </p>

      <h2>Wer darf herunterladen?</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Plan</th>
            <th scope="col">Wer herunterladen darf</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Starter (kostenlos)</th>
            <td>Niemand, nicht einmal die Person, die das Video aufgenommen hat</td>
          </tr>
          <tr>
            <th scope="row">Business und Business + AI</th>
            <td>Admins und Creators</td>
          </tr>
          <tr>
            <th scope="row">Education</th>
            <td>Nur Admins</td>
          </tr>
          <tr>
            <th scope="row">Enterprise</th>
            <td>Admins und Mitglieder (außer ein Admin schaltet Downloads für alle ab)</td>
          </tr>
        </tbody>
      </table>
      <p>
        Die Rollen Creator Lite und Viewer dürfen in keinem Plan herunterladen. Überlegst du, nur dafür auf einen bezahlten Plan zu wechseln, steht
        in <Link href="/de/blog/loom-kosten">Loom Kosten 2026</Link>, was jeder Plan kostet.
      </p>

      <h2>Zuschauern den Download erlauben</h2>
      <p>In einem bezahlten Plan kannst du auch den Personen, mit denen du teilst, den Download erlauben:</p>
      <ul>
        <li>
          <strong>Für ein Video:</strong> Video öffnen, „Settings“ wählen, „Allow downloads“ einschalten und die Seite neu laden.
        </li>
        <li>
          <strong>Für alle Videos:</strong> ein Video öffnen, unter „Settings“ zu „Set defaults…“ scrollen, den Tab „Audience“ öffnen,
          „Downloads“ einschalten und speichern.
        </li>
      </ul>
      <p>
        <strong>Der Haken:</strong> Zuschauer können nur herunterladen, wenn sie bei Loom angemeldet sind und in einem bezahlten Arbeitsbereich die
        Rolle Creator oder Admin haben. Ein Kunde, der nur deinen Link ohne Loom-Konto öffnet, kann nicht herunterladen, egal was du einstellst.
      </p>

      <h2>Warum der Download-Button fehlt</h2>
      <ul>
        <li>Du bist im kostenlosen Plan oder hast die Rolle Creator Lite oder Viewer.</li>
        <li>Das Video wird noch verarbeitet. Warte ein paar Minuten, bei langen Aufnahmen bis zu 30.</li>
        <li>Es nutzt „Variables“ (personalisierte Versionen eines Videos). Die lassen sich nicht herunterladen.</li>
        <li>Es ist eine Meeting-Aufnahme, und du warst nicht der Organisator.</li>
        <li>Es ist größer als 20 GB, etwa drei Stunden in 4K. Dabei hilft nur Looms Support.</li>
        <li>Dein Enterprise-Admin hat Downloads für die Organisation abgeschaltet.</li>
      </ul>
      <p>Ist der Button da, aber es kommt keine Datei, empfiehlt Loom, Cache und Cookies zu löschen oder einen anderen Browser zu nehmen.</p>

      <h2>Was in der heruntergeladenen Datei fehlt</h2>
      <p>
        Die MP4 behält deine Kürzungen, aber nicht die Extras, die Loom darüberlegt: Calls to Action, entfernte Füllwörter und Pausen, Kapitel und
        Untertitel. Hast du in einem ungewöhnlichen Format aufgenommen, behält die Datei dieses Format und wirkt in anderen Playern vielleicht
        verzerrt. Loom empfiehlt deshalb 16:9.
      </p>

      <h2>Alle Loom-Videos auf einmal herunterladen?</h2>
      <p>
        Nicht direkt in Loom. Ein Massen-Download ist noch ein offener Funktionswunsch, also lädst du Videos einzeln herunter. Bei Hunderten
        Videos bieten manche Konkurrenten Umzugs-Tools an, etwa Tella Transfer und Cap mit einem Loom-Import.
      </p>
      <p>
        Vorsicht bei „Loom-Downloader“-Websites und Erweiterungen von Drittanbietern: Die meisten funktionieren nur bei öffentlichen Videos, und
        manche wollen dein Loom-Passwort oder deine Browser-Cookies, um an private Videos zu kommen. Das ist voller Zugriff auf dein Konto; gib es
        keinem Tool, dem du nicht vertraust.
      </p>

      <h2>Warum es wichtig ist, dass dir deine Videos gehören</h2>
      <p>
        Als Freelancer habe ich für Loom bezahlt, weil meine Kunden in Deutschland und Europa saßen und Videos einfacher waren als Meetings über
        die Zeitverschiebung hinweg. Meine Bibliothek wurde zum Archiv von allem, was ich ihnen geschickt hatte: Änderungen,
        Korrekturen, Übergaben. Ich habe nie ein Video heruntergeladen. Erst später wurde mir klar, dass alles in Looms Konto lag, nicht in meinem.
        Hätte ich aufhören wollen zu zahlen, hätte ich erst Hunderte Videos einzeln herunterladen müssen, denn im kostenlosen Plan kann niemand
        mehr herunterladen.
      </p>
      <p>
        Das ist ein Grund, warum ich <Link href="/de">Showthrough</Link> so gebaut habe, dass die Videos in deinem eigenen Cloudflare-Konto liegen
        statt in unserem. Das Verbinden ist ein Klick, den Rest richten wir ein. Ein Planwechsel kann dich nicht von deinen Aufnahmen aussperren,
        weil sie nie auf unseren Servern lagen, und du kannst jedes Video jederzeit als Datei herunterladen. Es ist dauerhaft kostenlos, und für
        Extras <Link href={PRICING}>zahlst du einmal</Link>.
      </p>

      <Faqs items={loomDownloadFaqs} />
    </>
  ),
};

/* ---------- All German posts ---------- */

/* ---------- Loom-Alternativen ---------- */

const loomAltFaqs = [
  {
    q: "Was ist die beste kostenlose Alternative zu Loom?",
    a: "Für Links zum Teilen ohne Video- und Zeitlimit Showthrough. Für eine Datei in Chrome ohne Limits Screenity. Für lange Aufnahmen in hoher Qualität OBS Studio. Cap ist die Open-Source-Variante mit Links, aber auch mit 5 Minuten pro Video.",
  },
  {
    q: "Warum suchen viele eine Alternative zu Loom?",
    a: "Der kostenlose Plan von Loom endet bei 25 Videos pro Person und 5 Minuten pro Aufnahme. Bezahlte Pläne kosten 18 US-Dollar pro Person und Monat, was sich in Teams schnell summiert.",
  },
  {
    q: "Gibt es eine Loom-Alternative ohne Zeitlimit?",
    a: "Ja. Showthrough, Screenity und OBS Studio haben in der kostenlosen Version kein Zeitlimit. Vidyard und Screencastify erlauben 30 Minuten pro Video, ScreenPal 15 Minuten.",
  },
  {
    q: "Gibt es eine Loom-Alternative, bei der die Videos nicht beim Anbieter liegen?",
    a: "Ja. Bei Showthrough liegen die Videos in deinem eigenen Cloudflare-Konto. Bei OBS, Screenity und den eingebauten Tools bleiben sie als Datei auf deinem Computer.",
  },
  {
    q: "Gibt es eine Loom-Alternative mit Einmalzahlung?",
    a: "Ja. Showthrough ist kostenlos ohne Limits; für Kommentare, Benachrichtigungen und Teams zahlst du einmal statt jeden Monat.",
  },
];

const loomAlternativen: PostDe = {
  slug: "loom-alternativen",
  en: "free-loom-alternatives",
  title: "Loom-Alternativen: 8 kostenlose Tools und was sie wirklich erlauben",
  metaTitle: "Loom-Alternativen: 8 kostenlose Tools im Vergleich",
  description:
    "8 kostenlose Alternativen zu Loom im Vergleich: Showthrough, Screenity, OBS, Cap, Vidyard, Screencastify, ScreenPal und Zight, mit den echten Limits jedes Gratis-Plans.",
  excerpt: "Acht Bildschirm-Recorder mit kostenlosem Plan, ihre echten Limits und welcher zu Kunden-Updates, Tutorials oder langen Aufnahmen passt.",
  published: "2026-11-30",
  updated: "2026-11-30",
  readingMinutes: 7,
  image: {
    src: "/blog/free-loom-alternatives.webp",
    alt: "Karten von Bildschirm-Recordern mit Limits wie 5 Minuten, 30 Minuten und 10 Videos, eine orange hervorgehobene Karte ohne Limit",
    width: 1600,
    height: 900,
  },
  faqs: loomAltFaqs,
  Body: () => (
    <>
      <p>
        Der kostenlose Plan von Loom endet bei 25 Videos und 5 Minuten pro Aufnahme (mehr dazu in <Link href="/de/blog/loom-kosten">Loom Kosten
        2026</Link>). Wer täglich Updates aufnimmt, stößt schnell an diese Grenze. Es gibt kostenlose Alternativen, die weiter gehen, aber jede hat
        ihren eigenen Haken: ein Monatslimit, ein Wasserzeichen oder gar keinen Link. Ich kenne das Problem: Als Freelancer musste ich wegen der 5
        Minuten oft zwei, drei Videos aufnehmen, um eine einzige Sache zu erklären, bis ich den bezahlten Plan für 18 $ genommen habe. Hier sind
        acht Alternativen, die sich lohnen, mit den echten Limits.
      </p>

      <Hero
        src="/blog/free-loom-alternatives.webp"
        alt="Karten von Bildschirm-Recordern mit Limits wie 5 Minuten, 30 Minuten und 10 Videos, eine orange hervorgehobene Karte ohne Limit"
      />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Für Links zum Teilen ohne Video- und Zeitlimit nimm <Link href="/de">Showthrough</Link>: Es nimmt in Chrome auf
          und kopiert den Link, sobald du stoppst. Für eine Datei in Chrome ohne Limits: Screenity. Für lange Aufnahmen in hoher Qualität am Desktop:
          OBS Studio. Cap gibt dir 25 kostenlose Links im Monat, je 5 Minuten.
        </p>
      </div>

      <p className="text-sm">
        Showthrough ist von uns. Gratis-Pläne geprüft am 22. November 2026 auf den Websites der Anbieter. Sie ändern sich oft, prüfe sie also, bevor
        du dich darauf verlässt.
      </p>

      <h2>Die Gratis-Pläne im Überblick</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">Limit im Gratis-Plan</th>
              <th scope="col">Link zum Teilen</th>
              <th scope="col">Am besten für</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Showthrough</th>
              <td>Kein Video- und kein Zeitlimit</td>
              <td>Ja, sobald du stoppst</td>
              <td>Kunden- und Team-Updates ohne Limits</td>
            </tr>
            <tr>
              <th scope="row">Screenity</th>
              <td>Kein Video- und kein Zeitlimit</td>
              <td>Nein, eine Datei</td>
              <td>Aufnehmen in Chrome ohne Limits</td>
            </tr>
            <tr>
              <th scope="row">OBS Studio</th>
              <td>Keine Limits</td>
              <td>Nein, eine Datei</td>
              <td>Lange Aufnahmen in hoher Qualität</td>
            </tr>
            <tr>
              <th scope="row">Cap</th>
              <td>25 Links im Monat, je 5 Minuten</td>
              <td>Ja</td>
              <td>Entwickler, die Open Source wollen</td>
            </tr>
            <tr>
              <th scope="row">Vidyard</th>
              <td>5 Videos im Monat, je 30 Minuten</td>
              <td>Ja</td>
              <td>Vertriebsvideos</td>
            </tr>
            <tr>
              <th scope="row">Screencastify</th>
              <td>10 Videos, je 30 Minuten, Wasserzeichen</td>
              <td>Ja</td>
              <td>Lehrkräfte und Schulen</td>
            </tr>
            <tr>
              <th scope="row">ScreenPal</th>
              <td>15 Minuten pro Aufnahme</td>
              <td>Ja</td>
              <td>Tutorials mit etwas Schnitt</td>
            </tr>
            <tr>
              <th scope="row">Zight</th>
              <td>5 Minuten pro Aufnahme, 720p, 1 GB Speicher</td>
              <td>Ja</td>
              <td>Screenshots, GIFs und kurze Clips</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>1. Showthrough: Links ohne Limits</h2>
      <p>
        <Link href="/de">Showthrough</Link> ist von uns, lies diesen Abschnitt also mit diesem Wissen. Es ist eine Chrome-Erweiterung, die Bildschirm,
        Kamera und Stimme aufnimmt und beim Stoppen einen Link kopiert. Der Gratis-Plan hat kein Limit bei Anzahl oder Länge der Videos und kein
        Wasserzeichen, und Zuschauer schauen im Browser, ohne Konto. Das geht, weil deine Videos in deinem eigenen Cloudflare-Konto liegen, das du mit
        einem Klick verbindest; die Einrichtung übernehmen wir.
      </p>
      <p>
        <strong>Der Haken:</strong> Du brauchst ein kostenloses Cloudflare-Konto. Kommentare, Reaktionen, Teammitglieder und Benachrichtigungen gibt
        es im bezahlten Plan, für den du <Link href={PRICING}>einmal zahlst</Link>, kein Abo. KI-Untertitel, Zusammenfassungen und ein Editor sind dort auch dabei.
      </p>

      <h2>2. Screenity: kostenlos und unbegrenzt in Chrome</h2>
      <p>
        <a href="https://screenity.io/extension" {...ext}>
          Screenity
        </a>{" "}
        ist eine Chrome-Erweiterung für Bildschirm, Tab oder Kamera. Der Recorder ist kostenlos und Open Source, ohne Wasserzeichen und ohne
        Zeitlimit, und du brauchst kein Konto. Während der Aufnahme kannst du auf den Bildschirm zeichnen, Bereiche verwischen und Klicks hervorheben.
      </p>
      <p>
        <strong>Der Haken:</strong> Das Video wird auf deinem Computer gespeichert; zum Verschicken musst du es selbst irgendwo hochladen. Der Editor
        mit Zooms und Untertiteln kostet extra.
      </p>

      <h2>3. OBS Studio: kostenlos, stark, aber aufwendig</h2>
      <p>
        <a href="https://obsproject.com" {...ext}>
          OBS Studio
        </a>{" "}
        ist kostenlos und Open Source für Windows, Mac und Linux, ohne Limits bei Anzahl oder Länge der Aufnahmen. Du mischst Bildschirm, Kamera und
        mehrere Mikrofone zu einem Video; die meisten Streamer und YouTuber nutzen es.
      </p>
      <p>
        <strong>Der Haken:</strong> Szenen und Quellen einzurichten dauert, und es gibt weder Editor noch Links. Für ein Zwei-Minuten-Update an einen
        Kunden ist es zu viel.
      </p>

      <h2>4. Cap: Open Source, mit kostenlosen Links</h2>
      <p>
        <a href="https://cap.so/pricing" {...ext}>
          Cap
        </a>{" "}
        ist die Open-Source-Variante, die Loom am nächsten kommt: aufnehmen unter Mac, Windows oder Linux und einen Link teilen. Der Gratis-Plan ist
        für private Nutzung und gibt dir 25 Links im Monat mit je bis zu 5 Minuten. Du kannst Cap auch selbst hosten.
      </p>
      <p>
        <strong>Der Haken:</strong> 5 Minuten pro geteiltem Video, also dasselbe Limit wie bei Loom gratis.
      </p>

      <h2>5. Vidyard: 30-Minuten-Videos, 5 im Monat</h2>
      <p>
        <a href="https://www.vidyard.com/pricing/" {...ext}>
          Vidyard
        </a>{" "}
        ist für Vertriebsteams gemacht. Der Gratis-Plan erlaubt bis zu 30 Minuten pro Video, sechsmal so lang wie Loom gratis.
      </p>
      <p>
        <strong>Der Haken:</strong> nur 5 Videos im Monat, und die meisten Extras wie Untertitel, eigene Vorschaubilder und Statistiken kosten.
      </p>

      <h2>6. Screencastify: gemacht für Schulen</h2>
      <p>
        <a href="https://www.screencastify.com/pricing" {...ext}>
          Screencastify
        </a>{" "}
        ist ein Chrome-Recorder, der bei Lehrkräften beliebt ist. Gratis gibt es 10 Videos mit bis zu 30 Minuten, die du behalten und teilen kannst.
      </p>
      <p>
        <strong>Der Haken:</strong> Kostenlose Videos tragen ein Wasserzeichen, was vor Kunden unprofessionell wirkt.
      </p>

      <h2>7. ScreenPal: 15 Minuten mit Editor</h2>
      <p>
        <a href="https://screenpal.com/plans" {...ext}>
          ScreenPal
        </a>
        , früher Screencast-O-Matic, nimmt gratis bis zu 15 Minuten am Stück auf und hat einen einfachen Editor zum Schneiden, Zuschneiden, für Text
        und Sprachaufnahmen.
      </p>
      <p>
        <strong>Der Haken:</strong> Der Gratis-Plan nimmt keinen Systemton auf, Ton vom Computer fehlt also im Video.
      </p>

      <h2>8. Zight: Screenshots, GIFs und kurze Videos</h2>
      <p>
        <a href="https://zight.com/pricing/" {...ext}>
          Zight
        </a>
        , früher CloudApp, vereint Screenshots, GIFs und Bildschirmaufnahmen in einer App. Gratis gibt es 5-Minuten-Aufnahmen in bis zu 720p, 1 GB
        Speicher insgesamt und Zugriff auf deine letzten 50 Aufnahmen.
      </p>
      <p>
        <strong>Der Haken:</strong> 5 Minuten und 1 GB sind bei täglicher Nutzung schnell voll.
      </p>

      <h2>Dein Computer hat vielleicht schon einen Recorder</h2>
      <p>
        Windows 11 (<Keys>Windows</Keys> + <Keys>Umschalt</Keys> + <Keys>R</Keys>), Mac (<Keys>Umschalt</Keys> + <Keys>Befehl</Keys> +{" "}
        <Keys>5</Keys>) und jedes Chromebook nehmen den Bildschirm kostenlos und ohne Zeitlimit auf. Wie Screenity und OBS liefern sie aber eine
        Datei, keinen Link. Alle Schritte stehen in <Link href="/de/blog/bildschirmaufnahme">Bildschirmaufnahme auf jedem Computer</Link>.
      </p>

      <h2>Welche Alternative passt zu dir?</h2>
      <ul>
        <li>
          <strong>Tägliche Updates an Kunden oder Kollegen, mit Link und ohne Limits:</strong> Showthrough. Ich habe jahrelang von Delhi aus für
          Kunden in Deutschland und Europa gearbeitet; ein kurzes Video statt eines Meetings hat bei 3,5 bis 4,5 Stunden Zeitverschiebung viel Zeit
          gespart.
        </li>
        <li>
          <strong>Ab und zu ein kurzes Update:</strong> Cap, oder du bleibst bei Loom gratis.
        </li>
        <li>
          <strong>Lange Walkthroughs oder Übergaben:</strong> Vidyard oder Screencastify (30 Minuten), oder Screenity, wenn du keinen Link brauchst.
        </li>
        <li>
          <strong>Tutorials und YouTube:</strong> OBS Studio, oder ScreenPal für einfachen Schnitt.
        </li>
        <li>
          <strong>Schulen:</strong> Screencastify.
        </li>
      </ul>

      <Faqs items={loomAltFaqs} />
    </>
  ),
};

/* ---------- Loom herunterladen (App) ---------- */

const loomAppFaqs = [
  {
    q: "Ist der Loom-Download kostenlos?",
    a: "Ja. Die Desktop-App, die Chrome-Erweiterung und die Handy-Apps sind kostenlos. Ohne bezahlten Plan gelten aber die Limits des Starter-Plans: 25 Videos pro Person und 5 Minuten pro Aufnahme.",
  },
  {
    q: "Brauche ich die Loom-App oder reicht die Chrome-Erweiterung?",
    a: "Für einfache Aufnahmen reicht die Erweiterung. Die Desktop-App kann mehr: bis zu 4K in bezahlten Plänen, Zeichnen auf dem Bildschirm und Sprechernotizen.",
  },
  {
    q: "Wo lade ich Loom für Windows oder Mac herunter?",
    a: "Auf der offiziellen Download-Seite von Loom (loom.com/download). Lade die App nur dort herunter, nicht von anderen Download-Portalen.",
  },
  {
    q: "Brauche ich ein Konto für Loom?",
    a: "Ja. Nach der Installation meldest du dich mit einem Loom- oder Atlassian-Konto an, sonst kannst du nicht aufnehmen.",
  },
  {
    q: "Gibt es eine Alternative zu Loom ohne Installation und ohne Limits?",
    a: "Ja. Showthrough ist eine Chrome-Erweiterung ohne Video- und Zeitlimit. Sie kopiert beim Stoppen einen Link, und die Videos liegen in deinem eigenen Cloudflare-Konto.",
  },
];

const loomApp: PostDe = {
  slug: "loom-herunterladen",
  title: "Loom herunterladen: Desktop-App, Chrome-Erweiterung und eine Alternative ohne Limits",
  metaTitle: "Loom herunterladen: App für Windows, Mac und Chrome",
  description:
    "Loom herunterladen für Windows, Mac, Chrome und Handy: wo du die App bekommst, wie du sie einrichtest, was gratis gilt und welche Alternative ohne 5-Minuten-Limit auskommt.",
  excerpt: "Wo du Loom für Windows, Mac, Chrome und Handy bekommst, Schritt für Schritt eingerichtet, und was im Gratis-Plan wirklich drin ist.",
  published: "2026-11-30",
  updated: "2026-11-30",
  readingMinutes: 5,
  image: {
    src: "/blog/loom-chrome-extension.webp",
    alt: "Ein Browserfenster mit geöffnetem Erweiterungsmenü und einer hervorgehobenen Aufnahme-Erweiterung, darunter drei Aufnahmearten: Bildschirm, Bildschirm mit Kamera und nur Kamera",
    width: 1600,
    height: 900,
  },
  faqs: loomAppFaqs,
  Body: () => (
    <>
      <p>
        Loom gibt es als Desktop-App für Windows und Mac, als Chrome-Erweiterung und als App fürs Handy. Alle sind kostenlos herunterzuladen, aber
        nicht alle können dasselbe, und der Gratis-Plan hat feste Grenzen. Hier siehst du, welche Version du brauchst, wie du sie einrichtest und was
        du tust, wenn dir die Limits im Weg stehen. Du willst nicht die App, sondern ein Loom-Video speichern? Dann lies{" "}
        <Link href="/de/blog/loom-videos-herunterladen">Loom-Videos herunterladen</Link>.
      </p>

      <Hero
        src="/blog/loom-chrome-extension.webp"
        alt="Ein Browserfenster mit geöffnetem Erweiterungsmenü und einer hervorgehobenen Aufnahme-Erweiterung, darunter drei Aufnahmearten: Bildschirm, Bildschirm mit Kamera und nur Kamera"
      />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Die Desktop-App lädst du auf der offiziellen Download-Seite von Loom herunter, die Erweiterung im Chrome Web
          Store. Beides ist gratis, aber im Starter-Plan auf 25 Videos und 5 Minuten pro Aufnahme begrenzt; bezahlte Pläne kosten 18 $ pro Person und
          Monat. Ohne diese Limits: <Link href="/de">Showthrough</Link>, kostenlos ohne Video- und Zeitlimit.
        </p>
      </div>

      <p className="text-sm">Geprüft am 24. November 2026 anhand der Hilfeseiten von Loom.</p>

      <h2>Welche Loom-Version brauchst du?</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Version</th>
              <th scope="col">Installation</th>
              <th scope="col">Beste Qualität</th>
              <th scope="col">Gut für</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Chrome-Erweiterung</th>
              <td>Sekunden, im Chrome Web Store</td>
              <td>720p gratis, 1080p bezahlt</td>
              <td>Schnelle Aufnahmen im Browser</td>
            </tr>
            <tr>
              <th scope="row">Desktop-App (Windows, Mac)</th>
              <td>Download und Installation</td>
              <td>Bis zu 4K in bezahlten Plänen</td>
              <td>Zeichnen, Sprechernotizen, ganze Apps</td>
            </tr>
            <tr>
              <th scope="row">Handy (iPhone, Android)</th>
              <td>App Store oder Google Play</td>
              <td>Je nach Gerät</td>
              <td>Videos unterwegs ansehen und aufnehmen</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Loom für Windows und Mac herunterladen</h2>
      <ol>
        <li>
          Öffne die{" "}
          <a href="https://www.loom.com/download" {...ext}>
            offizielle Download-Seite von Loom
          </a>{" "}
          und lade die Version für dein System herunter. Nimm die App nur von dort, nicht von anderen Download-Portalen.
        </li>
        <li>Installiere die App: unter Windows per Doppelklick auf die Datei, am Mac durch Ziehen in den Ordner „Programme“.</li>
        <li>Melde dich mit deinem Loom- oder Atlassian-Konto an oder erstelle ein kostenloses Konto.</li>
        <li>
          Erlaube die Bildschirmaufnahme, das Mikrofon und die Kamera. Am Mac geht das unter Systemeinstellungen &gt; Datenschutz &amp;
          Sicherheit.
        </li>
        <li>Wähle Bildschirm und Kamera, nur Bildschirm oder nur Kamera, und starte die Aufnahme. Beim Stoppen öffnet sich das Video mit einem Link.</li>
      </ol>

      <h2>Die Loom-Erweiterung für Chrome</h2>
      <p>
        Wenn du nur im Browser aufnimmst, reicht die Erweiterung: Suche im Chrome Web Store nach <strong>Loom</strong>, klicke auf „Hinzufügen“,
        hefte sie über das Puzzle-Symbol an und melde dich an. Sie nimmt den ganzen Bildschirm, ein Fenster oder einen Tab auf, mit oder ohne
        Kamera. Zeichnen auf dem Bildschirm und Sprechernotizen gibt es nur in der Desktop-App. Ich habe Loom als Freelancer fast immer über die
        Erweiterung genutzt; für Updates an Kunden hat sie gereicht.
      </p>

      <h2>Was im Gratis-Plan drin ist</h2>
      <ul>
        <li>
          <strong>25 Videos pro Person.</strong> Danach musst du alte Videos löschen oder bezahlen.
        </li>
        <li>
          <strong>5 Minuten pro Bildschirmaufnahme.</strong> Die Aufnahme stoppt dann.
        </li>
        <li>
          <strong>Bis zu 720p in der Erweiterung.</strong>
        </li>
        <li>
          <strong>Bezahlte Pläne</strong> ab 18 $ pro Person und Monat. Alle Preise stehen in <Link href="/de/blog/loom-kosten">Loom Kosten 2026</Link>.
        </li>
      </ul>

      <h2>Die Alternative: ohne 5-Minuten-Limit, ohne Abo</h2>
      <p>
        Loom war jahrelang mein meistgenutztes Tool als Freelancer. Ich habe damit Updates an Kunden in Deutschland und Europa geschickt, statt bei
        3,5 bis 4,5 Stunden Zeitverschiebung ein gemeinsames Meeting zu suchen. Im Gratis-Plan musste ich wegen der 5 Minuten oft zwei, drei
        Videos aufnehmen, um eine einzige Sache zu erklären. Irgendwann habe ich den Plan für 18 $ im Monat gekauft, und als zwei, drei Leute mit
        mir gearbeitet haben, wurde es richtig teuer, weil Loom pro Person abrechnet.
      </p>
      <p>
        Deshalb habe ich <Link href="/de">Showthrough</Link> gebaut. Es ist eine Chrome-Erweiterung, du lädst also keine App herunter. Du nimmst
        Bildschirm, Kamera und Stimme auf, und sobald du stoppst, ist der Link kopiert. Es gibt kein Video- und kein Zeitlimit, die Videos liegen in
        deinem eigenen Cloudflare-Konto, und für Kommentare und Teams <Link href={PRICING}>zahlst du einmal</Link> statt jeden Monat. Weitere
        Optionen findest du in <Link href="/de/blog/loom-alternativen">Loom-Alternativen: 8 kostenlose Tools</Link>.
      </p>

      <Faqs items={loomAppFaqs} />
    </>
  ),
};

/* ---------- Asynchrone Kommunikation ---------- */

const asyncFaqs = [
  {
    q: "Was ist asynchrone Kommunikation?",
    a: "Asynchrone Kommunikation ist jede Nachricht, auf die niemand sofort antworten muss. Du schickst sie, wenn es dir passt, und die andere Person liest, schaut und antwortet, wenn es ihr passt. E-Mails, aufgenommene Videos, geteilte Dokumente und Kommentare sind asynchron.",
  },
  {
    q: "Was ist ein Beispiel für asynchrone Kommunikation?",
    a: "Ein zweiminütiges Bildschirmvideo, in dem du einem Kunden die Änderungen an seiner Website zeigst und das du als Link schickst, statt einen Termin zu buchen. Weitere Beispiele: ein schriftliches Daily, Kommentare in einem Dokument oder ein Code-Review.",
  },
  {
    q: "Was ist der Unterschied zwischen synchroner und asynchroner Kommunikation?",
    a: "Synchrone Kommunikation passiert live, alle sind gleichzeitig dabei, etwa in Meetings und Telefonaten. Asynchrone Kommunikation läuft im eigenen Tempo jeder Person, etwa per E-Mail, Video oder Dokument.",
  },
  {
    q: "Ist Slack oder Teams synchron oder asynchron?",
    a: "Beides ist möglich. Asynchron, wenn Antworten in Threads kommen, wann es passt. Synchron, wenn alle innerhalb von Minuten antworten sollen.",
  },
  {
    q: "Wann ist ein Meeting besser als asynchrone Kommunikation?",
    a: "Bei dringenden Problemen, bei Themen, die schon dreimal hin und her gingen, bei heiklen Gesprächen und wenn du jemanden zum ersten Mal kennenlernst.",
  },
];

const asynchron: PostDe = {
  slug: "asynchrone-kommunikation",
  en: "async-communication",
  title: "Asynchrone Kommunikation: Bedeutung, Beispiele und wie sie im Team klappt",
  metaTitle: "Asynchrone Kommunikation: Bedeutung und Beispiele",
  description:
    "Asynchrone Kommunikation einfach erklärt: was sie bedeutet, der Unterschied zu synchron, Beispiele für Remote-Teams und Freelancer und wann ein Meeting doch besser ist.",
  excerpt: "Was asynchrone Kommunikation bedeutet, wie sie sich von Meetings unterscheidet, echte Beispiele und die Regeln, mit denen sie im Team funktioniert.",
  published: "2026-12-02",
  updated: "2026-12-02",
  readingMinutes: 7,
  image: {
    src: "/blog/async-kommunikation.webp",
    alt: "Drei Nachrichten mit Uhren für Morgen, Nachmittag und Abend, eine davon mit einem Video, als Bild für asynchrone Kommunikation",
    width: 1600,
    height: 900,
  },
  faqs: asyncFaqs,
  Body: () => (
    <>
      <p>
        Asynchrone Kommunikation ist das, was gute Remote-Arbeit trägt. Statt alle in ein Meeting zu holen, schickst du eine Nachricht, ein Dokument
        oder ein kurzes Video, und die anderen antworten, wenn sie Zeit haben. Hier erfährst du, was das genau bedeutet, wann es besser ist als ein
        Meeting und wie es im Team klappt.
      </p>

      <Hero src="/blog/async-kommunikation.webp" alt="Drei Nachrichten mit Uhren für Morgen, Nachmittag und Abend, eine davon mit einem Video, als Bild für asynchrone Kommunikation" />

      <div className="callout">
        <p>
          <strong>Kurz gesagt:</strong> Asynchrone Kommunikation ist jede Nachricht, auf die niemand sofort antworten muss. Du schickst sie, wenn es
          dir passt, die andere Person reagiert, wenn es ihr passt. E-Mails, aufgenommene Videos, geteilte Dokumente und Kommentare sind{" "}
          <strong>asynchron</strong>. Meetings, Telefonate und Live-Chats sind <strong>synchron</strong>: Alle müssen gleichzeitig da sein.
        </p>
      </div>

      <h2>Asynchron vs. synchron</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Asynchron</th>
              <th scope="col">Synchron</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Beispiele</th>
              <td>E-Mail, aufgenommene Videos, Dokumente, Kommentare, Projekt-Boards</td>
              <td>Meetings, Videocalls, Telefonate, Live-Chat</td>
            </tr>
            <tr>
              <th scope="row">Wann geantwortet wird</th>
              <td>Wenn es passt, oft innerhalb von Stunden</td>
              <td>Sofort</td>
            </tr>
            <tr>
              <th scope="row">Gut für</th>
              <td>Updates, Reviews, Feedback, Entscheidungen, die einen Tag warten können</td>
              <td>Dringendes, Brainstorming, heikle Gespräche</td>
            </tr>
            <tr>
              <th scope="row">Nachteil</th>
              <td>Langsameres Hin und Her; braucht klare Worte</td>
              <td>Unterbricht die Konzentration; schwierig über Zeitzonen</td>
            </tr>
            <tr>
              <th scope="row">Bleibt nachlesbar</th>
              <td>Ja, automatisch</td>
              <td>Nur mit Protokoll oder Aufzeichnung</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Beispiele aus dem Arbeitsalltag</h2>
      <ul>
        <li>
          <strong>Ein Video statt eines Meetings.</strong> Zwei Minuten aufnehmen, die ein Design, einen Fehler oder ein fertiges Feature zeigen,
          und den Link schicken.
        </li>
        <li>
          <strong>Ein schriftliches Daily.</strong> Alle schreiben, was sie erledigt haben, was als Nächstes kommt und was sie blockiert, statt
          eines täglichen Calls.
        </li>
        <li>
          <strong>Kommentare im Dokument.</strong> Ein Angebot wird direkt im Dokument geprüft, jeder zu seiner Zeit.
        </li>
        <li>
          <strong>Code-Review.</strong> Entwickler kommentieren einen Pull Request, statt ihn gemeinsam live durchzugehen.
        </li>
        <li>
          <strong>Ein Kunden-Update.</strong> Eine kurze Aufnahme des Wochenfortschritts, die der Kunde anschaut, wenn er sein Postfach öffnet.
        </li>
      </ul>

      <h2>Warum Teams auf asynchron umstellen</h2>
      <ul>
        <li>
          <strong>Weniger Unterbrechungen.</strong> Lange Phasen konzentrierter Arbeit statt eines Tages voller Calls.
        </li>
        <li>
          <strong>Zeitzonen spielen keine Rolle mehr.</strong> Niemand muss um 23 Uhr in ein Meeting für ein Fünf-Minuten-Update.
        </li>
        <li>
          <strong>Bessere Antworten.</strong> Man antwortet, nachdem man nachgedacht hat, nicht spontan.
        </li>
        <li>
          <strong>Alles bleibt nachlesbar.</strong> Entscheidungen und Erklärungen sind auffindbar, neue Kollegen holen sich den Stand selbst.
        </li>
      </ul>
      <p>
        GitLab arbeitet komplett remote und macht asynchron zum Standard. Wie, steht in seinem öffentlichen{" "}
        <a href="https://handbook.gitlab.com/handbook/company/culture/all-remote/asynchronous/" {...ext}>
          Handbuch zur asynchronen Kommunikation
        </a>{" "}
        (auf Englisch), einer der gründlichsten Anleitungen zum Thema.
      </p>

      <h2>Wann ein Meeting doch besser ist</h2>
      <p>Asynchron ist der Standard, keine Regel. Wechsle in einen Call, wenn:</p>
      <ul>
        <li>etwas dringend ist oder gerade kaputt ist,</li>
        <li>ein Thema schon dreimal hin und her ging, ohne voranzukommen,</li>
        <li>ihr brainstormt oder eine große Entscheidung mit vielen Meinungen trefft,</li>
        <li>das Gespräch heikel ist, etwa Feedback zur Arbeit einer Person oder ein schwieriges Kundenthema,</li>
        <li>du jemanden zum ersten Mal triffst und Vertrauen aufbaust.</li>
      </ul>

      <h2>Asynchron als Freelancer</h2>
      <p>
        Ich habe fünf Jahre als Freelancer gearbeitet, von Delhi aus, viel für Kunden in Deutschland und Europa. Bei 3,5 bis 4,5 Stunden
        Zeitverschiebung war ein Meeting-Termin, der beiden passt, jedes Mal ein kleines Projekt. Und Kunden wollten ständig kleine Updates: eine
        Änderung, einen behobenen Fehler, den Stand des Projekts. Die Wahl war meist: ein Call für ein Zwei-Minuten-Update oder eine Nachricht, so
        lang wie ein Artikel.
      </p>
      <p>
        Ein kurzes Bildschirmvideo hat beides gelöst. Der Kunde sieht genau, was sich geändert hat, hört warum und schaut es sich an, wenn sein Tag
        beginnt. Ich bleibe konzentriert, und es gibt eine Aufzeichnung dessen, was wir besprochen haben. Diese Updates würde ich immer asynchron
        schicken:
      </p>
      <ul>
        <li>
          <strong>Tägliche oder wöchentliche Updates:</strong> was fertig ist, was als Nächstes kommt, was ich vom Kunden brauche.
        </li>
        <li>
          <strong>Design- und Website-Reviews:</strong> die Seite durchgehen und jede Entscheidung erklären.
        </li>
        <li>
          <strong>Übergaben:</strong> wie man die Seite bearbeitet, wo was liegt, was zu tun ist, wenn etwas kaputtgeht.
        </li>
        <li>
          <strong>Fehlermeldungen:</strong> den Fehler zeigen, statt ihn zu beschreiben.
        </li>
      </ul>

      <h2>So klappt asynchrone Kommunikation</h2>
      <ol>
        <li>
          <strong>Gib den ganzen Kontext.</strong> Schreib oder sprich so, als wüsste die andere Person nichts vom letzten Gespräch. Verlinke das
          Dokument, das Design oder das Ticket.
        </li>
        <li>
          <strong>Fang mit der Bitte an.</strong> Sag zuerst, was du brauchst: eine Entscheidung, Feedback oder nichts (nur zur Info).
        </li>
        <li>
          <strong>Nenne eine Frist.</strong> „Kannst du bis Donnerstag antworten?“ verhindert, dass asynchron zu ewigem Warten wird.
        </li>
        <li>
          <strong>Halte Videos kurz.</strong> Zwei bis fünf Minuten, ein Thema pro Video. Braucht es zwanzig Minuten, braucht es vielleicht ein
          Meeting.
        </li>
        <li>
          <strong>Zeigen statt beschreiben.</strong> Ein Bildschirmvideo schlägt drei Absätze darüber, wo man klicken muss.
        </li>
        <li>
          <strong>Vereinbart Antwortzeiten.</strong> Zum Beispiel: Nachrichten innerhalb eines Arbeitstags, Dringendes per Telefon.
        </li>
      </ol>

      <h3>Ein einfaches asynchrones Daily</h3>
      <p>Jeden Tag zur gleichen Zeit, schriftlich oder als Ein-Minuten-Video:</p>
      <ul>
        <li>
          <strong>Erledigt:</strong> was ich seit gestern geschafft habe
        </li>
        <li>
          <strong>Als Nächstes:</strong> woran ich heute arbeite
        </li>
        <li>
          <strong>Blockiert:</strong> was ich von wem brauche, und bis wann
        </li>
      </ul>

      <h2>Tools für asynchrone Kommunikation</h2>
      <ul>
        <li>
          <strong>Schreiben:</strong> E-Mail, Threads in Slack oder Teams, geteilte Dokumente wie Google Docs oder Notion.
        </li>
        <li>
          <strong>Projekte:</strong> Boards und Ticketsysteme wie Trello, Linear oder Jira, wo der Status direkt bei der Arbeit steht.
        </li>
        <li>
          <strong>Video:</strong> Bildschirm-Recorder, die dir einen Link geben, damit du zeigen statt schreiben kannst.
        </li>
      </ul>
      <p>
        Für Video habe ich <Link href="/de">Showthrough</Link> gebaut: eine Chrome-Erweiterung, die Bildschirm, Kamera und Stimme aufnimmt und den
        Link kopiert, sobald du stoppst. Sie ist kostenlos, ohne Video- und Zeitlimit, und die Videos liegen in deinem eigenen Cloudflare-Konto. Für
        Kommentare an der genauen Stelle im Video und für Teams <Link href={PRICING}>zahlst du einmal</Link>. Wie du überhaupt aufnimmst, steht in{" "}
        <Link href="/de/blog/bildschirmaufnahme">Bildschirmaufnahme auf jedem Computer</Link>.
      </p>

      <Faqs items={asyncFaqs} />
    </>
  ),
};

export const postsDe: PostDe[] = [hub, windows, mac, programme, loomKosten, loomDownload, loomAlternativen, loomApp, asynchron];

export function getPostDe(slug: string) {
  return postsDe.find((p) => p.slug === slug);
}

// Every post with an English twin must be listed in lib/i18n/blog-map.ts (checked at build).
for (const post of postsDe) {
  if (post.en && blogTwinsDe[post.slug] !== post.en) throw new Error(`Add ${post.slug} ↔ ${post.en} to lib/i18n/blog-map.ts`);
}
