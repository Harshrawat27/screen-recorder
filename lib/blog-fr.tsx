import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Post } from "@/lib/blog";
import { blogTwinsFrToEn } from "@/lib/i18n/blog-map";

// French blog posts (/fr/blog). Written for French searches (keyword research, November 2026:
// "enregistrer son écran", "enregistrement écran", "enregistreur d'écran" ~1,600–1,900 searches a
// month each in France), not word-for-word translations. `en` is the English post on the same topic.
// Prices and limits are the ones checked for the English and German posts; update all of them together.
//
// The French site uses "vous". Showthrough in every post: free with no video or time limit, a link
// the moment you stop, videos in your own Cloudflare, and "payer une fois" linking to /fr#pricing.

export type PostFr = Post & { en?: string };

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
      <h2>Questions fréquentes</h2>
      {items.map((f) => (
        <div key={f.q}>
          <h3>{f.q}</h3>
          <p>{f.a}</p>
        </div>
      ))}
    </>
  );
}

const ext = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;
const PRICING = "/fr#pricing";

/* ---------- Enregistrer son écran (hub) ---------- */

const hubFaqs = [
  {
    q: "Comment enregistrer son écran sur PC ?",
    a: "Sous Windows 11, appuyez sur Windows + Maj + R et sélectionnez une zone. Sous Windows 10, ouvrez l’application à filmer et appuyez sur Windows + Alt + R pour lancer la Xbox Game Bar.",
  },
  {
    q: "Comment enregistrer son écran sur Mac ?",
    a: "Appuyez sur Maj + Cmd + 5, choisissez l’écran entier, une fenêtre ou une zone, puis cliquez sur Enregistrer. La vidéo est enregistrée en .mov sur le Bureau.",
  },
  {
    q: "Comment enregistrer son écran avec le son ?",
    a: "Tous les outils intégrés enregistrent votre micro. Le son de l’ordinateur est pris en charge par l’Outil Capture d’écran de Windows 11, la Xbox Game Bar, le Chromebook et le Mac à partir de macOS 27. Dans le navigateur, une extension Chrome enregistre le son de l’onglet.",
  },
  {
    q: "Existe-t-il un enregistreur d’écran gratuit sans limite de durée ?",
    a: "Oui. Les outils intégrés de Windows, du Mac et du Chromebook n’ont pas de limite fixe. Showthrough est aussi gratuit, sans limite de vidéos ni de durée, et vous donne directement un lien au lieu d’un fichier.",
  },
  {
    q: "Comment envoyer un enregistrement d’écran ?",
    a: "Un fichier doit être déposé quelque part, par exemple sur un cloud, avec un lien de partage. Le plus rapide est un enregistreur qui copie un lien dès que vous arrêtez, comme Showthrough.",
  },
];

const hub: PostFr = {
  slug: "enregistrer-son-ecran",
  title: "Comment enregistrer son écran sur PC, Mac et Chrome (avec le son)",
  metaTitle: "Enregistrer son écran : PC, Mac et Chrome, avec le son",
  description:
    "Comment enregistrer son écran sous Windows, sur Mac, sur Chromebook et dans Chrome : raccourcis clavier, enregistrement avec le son, où trouver la vidéo et comment l’envoyer.",
  excerpt: "Les raccourcis pour enregistrer votre écran sur chaque ordinateur, avec le son, et comment envoyer la vidéo ensuite.",
  published: "2026-11-30",
  updated: "2026-11-30",
  readingMinutes: 6,
  image: {
    src: "/blog/bildschirmaufnahme.webp",
    alt: "Trois ordinateurs portables sous Windows, Mac et Chromebook, chacun avec un cadre d’enregistrement orange en pointillés et un point rouge d’enregistrement",
    width: 1600,
    height: 900,
  },
  faqs: hubFaqs,
  Body: () => (
    <>
      <p>
        Votre ordinateur sait déjà enregistrer son écran, sans rien installer. Il suffit de connaître le bon raccourci. Voici la méthode la plus
        rapide sous Windows, sur Mac, sur Chromebook et dans Chrome, comment ajouter le son, et quoi faire quand quelqu’un d’autre doit voir la
        vidéo.
      </p>

      <Hero
        src="/blog/bildschirmaufnahme.webp"
        alt="Trois ordinateurs portables sous Windows, Mac et Chromebook, chacun avec un cadre d’enregistrement orange en pointillés et un point rouge d’enregistrement"
      />

      <div className="callout">
        <p>
          <strong>En bref :</strong> Windows 11 : <Keys>Windows</Keys> + <Keys>Maj</Keys> + <Keys>R</Keys>. Windows 10 : <Keys>Windows</Keys> +{" "}
          <Keys>Alt</Keys> + <Keys>R</Keys>. Mac : <Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>. Chromebook : <Keys>Maj</Keys> +{" "}
          <Keys>Ctrl</Keys> + <Keys>Afficher les fenêtres</Keys>. Vous voulez un lien plutôt qu’un fichier ? <Link href="/fr">Showthrough</Link> est
          gratuit, sans limite de vidéos ni de durée.
        </p>
      </div>

      <h2>Les raccourcis en un coup d’œil</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Système</th>
              <th scope="col">Raccourci</th>
              <th scope="col">Outil intégré</th>
              <th scope="col">La vidéo va dans</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Windows 11</th>
              <td>Windows + Maj + R</td>
              <td>Outil Capture d’écran</td>
              <td>Vidéos &gt; Enregistrements d’écran (MP4)</td>
            </tr>
            <tr>
              <th scope="row">Windows 10 et 11</th>
              <td>Windows + Alt + R</td>
              <td>Xbox Game Bar</td>
              <td>Vidéos &gt; Captures (MP4)</td>
            </tr>
            <tr>
              <th scope="row">Mac</th>
              <td>Maj + Cmd + 5</td>
              <td>Capture d’écran</td>
              <td>Bureau (.mov)</td>
            </tr>
            <tr>
              <th scope="row">Chromebook</th>
              <td>Maj + Ctrl + Afficher les fenêtres</td>
              <td>Capture d’écran</td>
              <td>Téléchargements (.webm)</td>
            </tr>
            <tr>
              <th scope="row">Chrome (tout ordinateur)</th>
              <td>Clic sur l’icône de l’extension</td>
              <td>Une extension comme Showthrough</td>
              <td>Un lien à partager</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Enregistrer son écran sur PC (Windows)</h2>
      <p>
        Sous <strong>Windows 11</strong>, le plus simple est l’Outil Capture d’écran. Appuyez sur <Keys>Windows</Keys> + <Keys>Maj</Keys> +{" "}
        <Keys>R</Keys>, tracez un cadre autour de la zone à filmer et cliquez sur Démarrer. Dans les versions récentes, la barre d’outils permet
        d’activer votre micro et le son du système (le son de l’ordinateur).
      </p>
      <p>
        Sous <strong>Windows 10</strong>, utilisez la Xbox Game Bar : ouvrez l’application à montrer et appuyez sur <Keys>Windows</Keys> +{" "}
        <Keys>Alt</Keys> + <Keys>R</Keys>. Elle n’enregistre qu’une fenêtre d’application à la fois, pas le bureau. Pour filmer l’écran entier
        sous Windows 10, PowerPoint fait l’affaire : Insertion &gt; Enregistrement de l’écran. Toutes les étapes sont dans{" "}
        <Link href="/fr/blog/enregistrer-son-ecran-windows">enregistrer son écran sur PC Windows 11 et 10</Link>.
      </p>

      <h2>Enregistrer son écran sur Mac</h2>
      <p>
        Appuyez sur <Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>. Une barre apparaît en bas de l’écran : choisissez l’écran entier, une
        fenêtre ou une zone, sélectionnez votre micro dans « Options », puis cliquez sur « Enregistrer ». Pour arrêter, appuyez sur{" "}
        <Keys>Cmd</Keys> + <Keys>Ctrl</Keys> + <Keys>Échap</Keys>. Le Mac n’enregistre le son des applications qu’à partir de macOS 27 ; avant,
        il faut passer par QuickTime avec un outil audio en plus, ou par un enregistreur qui le gère. Toutes les étapes sont dans{" "}
        <Link href="/fr/blog/enregistrer-son-ecran-mac">enregistrer son écran sur Mac avec le son</Link>.
      </p>

      <h2>Enregistrer son écran sur Chromebook</h2>
      <p>
        Appuyez sur <Keys>Maj</Keys> + <Keys>Ctrl</Keys> + <Keys>Afficher les fenêtres</Keys>. Si votre clavier n’a pas cette touche, utilisez{" "}
        <Keys>Ctrl</Keys> + <Keys>Maj</Keys> + <Keys>F5</Keys>. Choisissez « Enregistrement d’écran » ; la roue crantée permet d’ajouter le micro,
        le son de l’appareil et la caméra. Pour arrêter : <Keys>Recherche</Keys> + <Keys>Maj</Keys> + <Keys>X</Keys>. La vidéo se trouve ensuite
        dans « Téléchargements », au format .webm.
      </p>

      <h2>Enregistrer son écran dans Chrome, sur n’importe quel ordinateur</h2>
      <p>
        Sous Windows et sur Mac, Chrome n’a pas d’enregistreur intégré, mais une extension, si. Son avantage : elle fonctionne de la même façon
        partout, enregistre la caméra, la voix et le son de l’onglet, et il n’y a rien d’autre à installer.
      </p>
      <p>
        C’est pour cela que j’ai créé <Link href="/fr">Showthrough</Link>. Vous cliquez sur l’icône, enregistrez votre écran, votre caméra et votre
        voix, et dès que vous arrêtez, un lien est copié dans votre presse-papiers. La personne qui l’ouvre regarde dans son navigateur, sans
        compte. Il n’y a aucune limite de vidéos ni de durée, et vos vidéos sont stockées dans votre propre compte Cloudflare, pas sur nos
        serveurs. La connexion se fait en un clic, on s’occupe du reste.
      </p>

      <h2>Enregistrer avec le son</h2>
      <ul>
        <li>
          <strong>Votre voix (micro) :</strong> tous les outils intégrés l’enregistrent. Vérifiez que le micro est activé avant de commencer ;
          c’est la cause la plus fréquente des vidéos sans son.
        </li>
        <li>
          <strong>Le son de l’ordinateur :</strong> l’Outil Capture d’écran de Windows 11 dans ses versions récentes, la Xbox Game Bar, le
          Chromebook (« son de l’appareil ») et le Mac à partir de macOS 27.
        </li>
        <li>
          <strong>Le son d’un onglet du navigateur :</strong> une extension Chrome comme Showthrough l’enregistre avec votre voix, sans réglage
          supplémentaire.
        </li>
      </ul>

      <h2>Un fichier ou un lien ?</h2>
      <p>
        Les outils intégrés enregistrent un fichier. C’est parfait si vous voulez garder la vidéo ou la monter. Mais dès qu’un client ou votre
        équipe doit la voir, ça se complique : dix minutes de vidéo dépassent la taille de la plupart des pièces jointes, et l’envoi avec un lien
        de partage prend souvent plus de temps que l’enregistrement.
      </p>
      <p>
        J’ai travaillé pendant des années depuis Delhi avec des clients en Europe, dont des clients francophones, avec 3 h 30 à 4 h 30 de décalage
        horaire. Plutôt que de chercher
        un créneau de réunion qui convienne à tout le monde, j’envoyais de courtes vidéos : j’enregistrais, j’envoyais le lien, et le client
        regardait au début de sa journée. Pour ça, la vidéo doit être un lien, pas un fichier.
      </p>
      <p>
        Avec Showthrough, vous enregistrez gratuitement, sans limites, et partagez le lien tout de suite. Si vous voulez ensuite les commentaires,
        les notifications et toute votre équipe, <Link href={PRICING}>vous payez une seule fois</Link>, sans abonnement. Pour les autres options,
        voyez <Link href="/fr/blog/meilleurs-enregistreurs-ecran-gratuits">les meilleurs enregistreurs d’écran gratuits</Link>.
      </p>

      <Faqs items={hubFaqs} />
    </>
  ),
};

/* ---------- Meilleurs enregistreurs d'écran gratuits ---------- */

const gratuitsFaqs = [
  {
    q: "Quel est le meilleur enregistreur d’écran gratuit ?",
    a: "Cela dépend de ce que vous faites de la vidéo. Pour l’envoyer à un client ou à une équipe, Showthrough donne un lien gratuit sans limite. Pour des enregistrements longs en haute qualité, OBS Studio. Pour un enregistrement rapide à garder, l’outil intégré à votre ordinateur.",
  },
  {
    q: "Existe-t-il un enregistreur d’écran gratuit sans filigrane ?",
    a: "Oui : Showthrough, OBS Studio, Screenity et les outils intégrés de Windows, du Mac et du Chromebook n’ajoutent pas de filigrane. Les versions gratuites de Screencastify en ajoutent un.",
  },
  {
    q: "Existe-t-il un enregistreur d’écran gratuit sans limite de durée ?",
    a: "Oui : Showthrough, Screenity, OBS Studio et les outils intégrés n’ont pas de limite de durée. Loom gratuit s’arrête à 5 minutes, ScreenPal à 15 minutes, Vidyard et Screencastify à 30 minutes.",
  },
  {
    q: "Quel enregistreur d’écran gratuit pour Chrome ?",
    a: "Showthrough si vous voulez un lien à partager sans limite, Screenity si vous voulez un fichier. Les deux fonctionnent sous Windows, sur Mac et sur Chromebook.",
  },
  {
    q: "Loom est-il gratuit ?",
    a: "Loom a une offre gratuite limitée à 25 vidéos par personne et 5 minutes par enregistrement. Les offres payantes commencent à 18 $ par personne et par mois.",
  },
];

const gratuits: PostFr = {
  slug: "meilleurs-enregistreurs-ecran-gratuits",
  en: "best-screen-recorders",
  title: "Les 9 meilleurs enregistreurs d’écran gratuits en 2026 (et leurs vraies limites)",
  metaTitle: "Enregistreur d’écran gratuit : les 9 meilleurs en 2026",
  description:
    "Les 9 meilleurs enregistreurs d’écran gratuits pour PC, Mac et Chrome : limites de durée, filigrane, lien de partage, et lequel choisir selon votre usage.",
  excerpt: "Neuf enregistreurs d’écran gratuits comparés, avec les vraies limites de chaque version gratuite et lequel choisir.",
  published: "2026-11-30",
  updated: "2026-11-30",
  readingMinutes: 7,
  image: {
    src: "/blog/best-screen-recorders.webp",
    alt: "Plusieurs fenêtres d’applications avec des boutons d’enregistrement côte à côte, pour comparer des enregistreurs d’écran",
    width: 1600,
    height: 900,
  },
  faqs: gratuitsFaqs,
  Body: () => (
    <>
      <p>
        Beaucoup d’enregistreurs d’écran se disent gratuits, mais la version gratuite cache souvent une limite : 5 minutes par vidéo, un
        filigrane, ou un nombre de vidéos par mois. Voici les neuf qui valent la peine en 2026, avec ce que leur version gratuite permet vraiment,
        et lequel choisir selon ce que vous enregistrez.
      </p>

      <Hero
        src="/blog/best-screen-recorders.webp"
        alt="Plusieurs fenêtres d’applications avec des boutons d’enregistrement côte à côte, pour comparer des enregistreurs d’écran"
      />

      <div className="callout">
        <p>
          <strong>En bref :</strong> pour envoyer une vidéo par lien, sans limite : <Link href="/fr">Showthrough</Link>. Pour un fichier dans
          Chrome, sans limite : Screenity. Pour des enregistrements longs et de qualité sur ordinateur : OBS Studio. Pour un enregistrement rapide à
          garder : l’outil déjà intégré à votre ordinateur.
        </p>
      </div>

      <p className="text-sm">
        Showthrough est notre produit. Il figure dans la liste avec ses défauts, comme les autres. Versions gratuites vérifiées fin novembre 2026
        sur le site de chaque éditeur ; elles changent souvent, vérifiez avant de vous y fier.
      </p>

      <h2>Les versions gratuites en un coup d’œil</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Outil</th>
              <th scope="col">Limite de la version gratuite</th>
              <th scope="col">Lien de partage</th>
              <th scope="col">Idéal pour</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Showthrough</th>
              <td>Aucune limite de vidéos ni de durée</td>
              <td>Oui, dès l’arrêt</td>
              <td>Mises à jour pour clients et équipes</td>
            </tr>
            <tr>
              <th scope="row">Outils intégrés</th>
              <td>Aucune limite</td>
              <td>Non, un fichier</td>
              <td>Enregistrements rapides à garder</td>
            </tr>
            <tr>
              <th scope="row">OBS Studio</th>
              <td>Aucune limite</td>
              <td>Non, un fichier</td>
              <td>Vidéos longues et de qualité</td>
            </tr>
            <tr>
              <th scope="row">Screenity</th>
              <td>Aucune limite de vidéos ni de durée</td>
              <td>Non, un fichier</td>
              <td>Enregistrer dans Chrome sans limite</td>
            </tr>
            <tr>
              <th scope="row">Loom</th>
              <td>25 vidéos, 5 minutes chacune</td>
              <td>Oui</td>
              <td>Messages courts et occasionnels</td>
            </tr>
            <tr>
              <th scope="row">Cap</th>
              <td>25 liens par mois, 5 minutes chacun</td>
              <td>Oui</td>
              <td>Développeurs qui veulent de l’open source</td>
            </tr>
            <tr>
              <th scope="row">ScreenPal</th>
              <td>15 minutes par enregistrement</td>
              <td>Oui</td>
              <td>Tutoriels avec un peu de montage</td>
            </tr>
            <tr>
              <th scope="row">Vidyard</th>
              <td>5 vidéos par mois, 30 minutes chacune</td>
              <td>Oui</td>
              <td>Vidéos de prospection commerciale</td>
            </tr>
            <tr>
              <th scope="row">Screencastify</th>
              <td>10 vidéos, 30 minutes chacune, filigrane</td>
              <td>Oui</td>
              <td>Enseignants et salles de classe</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>1. Showthrough : un lien dès que vous arrêtez, sans limite</h2>
      <p>
        <Link href="/fr">Showthrough</Link> est une extension Chrome, donc elle fonctionne sous Windows, sur Mac et sur Chromebook. Elle enregistre
        votre écran, un onglet ou une fenêtre avec votre caméra, votre voix et le son de l’onglet, envoie la vidéo pendant que vous parlez, et
        copie un lien dès que vous arrêtez. La version gratuite n’a aucune limite de vidéos ni de durée et aucun filigrane, et vos spectateurs
        regardent sans créer de compte. C’est possible parce que vos vidéos sont stockées dans votre propre compte Cloudflare, connecté en un clic.
      </p>
      <p>
        <strong>Le hic :</strong> il faut un compte Cloudflare gratuit. Les commentaires, les notifications et les équipes font partie de l’offre
        payante, pour laquelle vous <Link href={PRICING}>payez une seule fois</Link> au lieu de chaque mois. Elle ajoute aussi un éditeur, des
        sous-titres et des résumés par IA. C’est nous qui le développons.
      </p>

      <h2>2. Les outils déjà intégrés à votre ordinateur</h2>
      <p>
        Windows 11 (<Keys>Windows</Keys> + <Keys>Maj</Keys> + <Keys>R</Keys>), Windows 10 (<Keys>Windows</Keys> + <Keys>Alt</Keys> +{" "}
        <Keys>R</Keys>), le Mac (<Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>) et chaque Chromebook savent enregistrer l’écran,
        gratuitement, sans filigrane ni limite de durée. Toutes les étapes sont dans{" "}
        <Link href="/fr/blog/enregistrer-son-ecran">comment enregistrer son écran sur PC, Mac et Chrome</Link>.
      </p>
      <p>
        <strong>Le hic :</strong> vous obtenez un fichier, sans lien et avec peu ou pas de montage.
      </p>

      <h2>3. OBS Studio : le plus puissant des gratuits</h2>
      <p>
        <a href="https://obsproject.com" {...ext}>
          OBS Studio
        </a>{" "}
        est gratuit et open source, pour Windows, Mac et Linux. Vous composez des scènes avec votre écran, votre caméra, des images et plusieurs
        sources audio, et vous enregistrez en haute qualité sans filigrane ni limite. C’est l’outil de la plupart des streamers et youtubeurs.
      </p>
      <p>
        <strong>Le hic :</strong> la configuration demande du temps, et il n’y a ni éditeur ni lien de partage. C’est beaucoup pour une mise à jour
        de deux minutes à un client.
      </p>

      <h2>4. Screenity : gratuit et illimité dans Chrome</h2>
      <p>
        <a href="https://screenity.io/extension" {...ext}>
          Screenity
        </a>{" "}
        est une extension Chrome qui enregistre l’écran, un onglet ou la caméra. L’enregistreur est gratuit et open source, sans filigrane, sans
        limite de durée et sans compte. Vous pouvez dessiner sur l’écran, flouter des zones et mettre les clics en évidence.
      </p>
      <p>
        <strong>Le hic :</strong> la vidéo est enregistrée sur votre ordinateur ; pour l’envoyer, il faut la déposer ailleurs vous-même. L’éditeur,
        avec zooms et sous-titres, est payant.
      </p>

      <h2>5. Loom : le plus connu, mais limité en gratuit</h2>
      <p>
        Loom enregistre via une extension Chrome, une application de bureau ou un téléphone, et donne un lien que vos spectateurs peuvent
        commenter. C’est l’outil le plus répandu pour les messages vidéo en entreprise.
      </p>
      <p>
        <strong>Le hic :</strong> la version gratuite s’arrête à 25 vidéos par personne et 5 minutes par enregistrement, en 720p dans
        l’extension. Les offres payantes coûtent 18 $ par personne et par mois. Quand j’étais freelance, j’utilisais surtout l’extension Chrome de
        Loom, et à cause de ces 5 minutes je devais souvent enregistrer deux ou trois vidéos pour expliquer une seule chose, jusqu’à ce que je
        prenne l’offre à 18 $.
      </p>

      <h2>6. Cap : open source, avec des liens gratuits</h2>
      <p>
        <a href="https://cap.so/pricing" {...ext}>
          Cap
        </a>{" "}
        est l’équivalent open source le plus proche de Loom : vous enregistrez sur Mac, Windows ou Linux et obtenez un lien. La version gratuite,
        pour un usage personnel, donne 25 liens par mois de 5 minutes maximum.
      </p>
      <p>
        <strong>Le hic :</strong> 5 minutes par vidéo partagée, comme Loom gratuit, et l’usage professionnel demande Cap Pro.
      </p>

      <h2>7. ScreenPal : 15 minutes avec un éditeur</h2>
      <p>
        <a href="https://screenpal.com/plans" {...ext}>
          ScreenPal
        </a>
        , anciennement Screencast-O-Matic, permet d’enregistrer jusqu’à 15 minutes en gratuit, avec un éditeur simple pour couper, recadrer,
        ajouter du texte ou une voix off.
      </p>
      <p>
        <strong>Le hic :</strong> la version gratuite n’enregistre pas le son de l’ordinateur.
      </p>

      <h2>8. Vidyard : 30 minutes, 5 vidéos par mois</h2>
      <p>
        <a href="https://www.vidyard.com/pricing/" {...ext}>
          Vidyard
        </a>{" "}
        est pensé pour les équipes commerciales. Sa version gratuite permet des vidéos de 30 minutes, six fois plus que Loom gratuit.
      </p>
      <p>
        <strong>Le hic :</strong> seulement 5 vidéos par mois, et la plupart des extras (sous-titres, miniatures, statistiques) sont payants.
      </p>

      <h2>9. Screencastify : fait pour l’école</h2>
      <p>
        <a href="https://www.screencastify.com/pricing" {...ext}>
          Screencastify
        </a>{" "}
        est un enregistreur Chrome très utilisé par les enseignants. La version gratuite permet 10 vidéos de 30 minutes maximum.
      </p>
      <p>
        <strong>Le hic :</strong> les vidéos gratuites portent un filigrane, ce qui fait peu sérieux devant un client.
      </p>

      <h2>Lequel choisir ?</h2>
      <ul>
        <li>
          <strong>Freelances et agences qui envoient des mises à jour aux clients :</strong> Showthrough. Le client reçoit un lien et regarde sans
          rien installer. Avec mes clients en Europe, francophones compris, et plusieurs heures de décalage, une courte vidéo m’a souvent évité
          une réunion.
        </li>
        <li>
          <strong>Équipes à distance :</strong> Showthrough si vous ne voulez pas payer chaque mois par personne ; Loom si toute l’équipe l’utilise
          déjà et que les limites gratuites ne vous gênent pas.
        </li>
        <li>
          <strong>Tutoriels, cours et YouTube :</strong> OBS Studio, ou ScreenPal pour un montage simple.
        </li>
        <li>
          <strong>Écoles :</strong> Screencastify.
        </li>
        <li>
          <strong>Un enregistrement rapide à garder :</strong> l’outil intégré à votre ordinateur.
        </li>
      </ul>

      <h2>Comment choisir</h2>
      <ol>
        <li>
          <strong>Que se passe-t-il après l’arrêt ?</strong> Pour envoyer la vidéo, il vous faut un lien. Pour la garder ou la monter, un fichier
          suffit.
        </li>
        <li>
          <strong>À quelle fréquence enregistrez-vous ?</strong> Les limites de 5 minutes ou de quelques vidéos par mois sont vite atteintes si vous
          enregistrez tous les jours.
        </li>
        <li>
          <strong>Le filigrane vous gêne-t-il ?</strong> Devant un client, oui. Choisissez une version gratuite sans filigrane.
        </li>
        <li>
          <strong>Abonnement ou paiement unique ?</strong> Les prix mensuels par personne s’additionnent vite en équipe. Certains outils sont
          gratuits sans limite, d’autres se paient une fois.
        </li>
      </ol>

      <Faqs items={gratuitsFaqs} />
    </>
  ),
};

/* ---------- Enregistrer son écran sur PC (Windows) ---------- */

const windowsFaqs = [
  {
    q: "Comment enregistrer son écran avec le son sous Windows 11 ?",
    a: "Appuyez sur Windows + Maj + R, sélectionnez la zone, puis activez le micro et le son du système dans la barre avant de cliquer sur Démarrer. Si ces boutons manquent, mettez à jour l’Outil Capture d’écran dans le Microsoft Store.",
  },
  {
    q: "Où sont enregistrées les captures vidéo de l’écran sous Windows ?",
    a: "Les enregistrements de l’Outil Capture d’écran vont dans Vidéos > Enregistrements d’écran, ceux de la Xbox Game Bar dans Vidéos > Captures, au format MP4.",
  },
  {
    q: "Pourquoi Windows + Maj + R ne fonctionne pas ?",
    a: "L’enregistrement vidéo de l’Outil Capture d’écran n’existe que sous Windows 11. Mettez à jour Windows et l’outil. Sous Windows 10, utilisez la Xbox Game Bar ou PowerPoint.",
  },
  {
    q: "Peut-on enregistrer tout l’écran sous Windows 10 ?",
    a: "Pas avec la Xbox Game Bar, qui n’enregistre qu’une fenêtre d’application. PowerPoint (Insertion > Enregistrement de l’écran) enregistre une zone au choix ou l’écran entier.",
  },
  {
    q: "Y a-t-il une limite de durée ?",
    a: "Les outils intégrés à Windows n’ont pas de limite fixe ; seule la place libre sur le disque compte. Showthrough n’a pas non plus de limite de vidéos ni de durée et stocke les vidéos dans votre propre Cloudflare.",
  },
];

const windows: PostFr = {
  slug: "enregistrer-son-ecran-windows",
  en: "how-to-screen-record-on-windows",
  title: "Enregistrer son écran sur PC : Windows 11 et 10 (avec le son)",
  metaTitle: "Enregistrer son écran sur PC Windows 11 et 10, avec le son",
  description:
    "Comment enregistrer son écran sur PC : l’Outil Capture d’écran sous Windows 11, la Xbox Game Bar ou PowerPoint sous Windows 10. Avec le son, où trouver la vidéo et comment l’envoyer.",
  excerpt: "Trois façons gratuites d’enregistrer l’écran de votre PC, avec le son, où trouver la vidéo et quoi faire quand ça ne marche pas.",
  published: "2026-12-01",
  updated: "2026-12-01",
  readingMinutes: 6,
  image: {
    src: "/blog/enregistrer-son-ecran-windows.webp",
    alt: "Un ordinateur portable sous Windows avec un cadre d’enregistrement orange en pointillés autour d’une fenêtre, un bouton d’enregistrement et un micro",
    width: 1600,
    height: 900,
  },
  faqs: windowsFaqs,
  Body: () => (
    <>
      <p>
        Windows sait enregistrer l’écran sans rien installer. L’outil dépend de votre version : Windows 11 a l’Outil Capture d’écran, Windows 10
        et 11 ont la Xbox Game Bar, et avec Microsoft Office, PowerPoint peut aussi enregistrer. Voici les trois, comment ajouter le son, où
        trouver la vidéo et comment l’envoyer rapidement.
      </p>

      <Hero
        src="/blog/enregistrer-son-ecran-windows.webp"
        alt="Un ordinateur portable sous Windows avec un cadre d’enregistrement orange en pointillés autour d’une fenêtre, un bouton d’enregistrement et un micro"
      />

      <div className="callout">
        <p>
          <strong>En bref :</strong> sous Windows 11, appuyez sur <Keys>Windows</Keys> + <Keys>Maj</Keys> + <Keys>R</Keys>, tracez une zone,
          cliquez sur Démarrer puis sur Arrêter. La vidéo est enregistrée en MP4 dans Vidéos &gt; Enregistrements d’écran. Sous Windows 10, ouvrez
          l’application et appuyez sur <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys>. Pour un lien plutôt qu’un fichier,{" "}
          <Link href="/fr">Showthrough</Link> est gratuit, sans limite de vidéos ni de durée.
        </p>
      </div>

      <h2>Méthode 1 : l’Outil Capture d’écran (Windows 11)</h2>
      <p>
        C’est la méthode la plus simple sous Windows 11. Les étapes suivent{" "}
        <a href="https://support.microsoft.com/fr-fr/windows/use-snipping-tool-to-capture-screenshots-00246869-1843-655f-f220-97299b865f6b" {...ext}>
          le guide de Microsoft sur l’Outil Capture d’écran
        </a>
        .
      </p>
      <ol>
        <li>
          <strong>Lancez l’enregistrement.</strong> Appuyez sur <Keys>Windows</Keys> + <Keys>Maj</Keys> + <Keys>R</Keys>. Ou ouvrez l’Outil
          Capture d’écran, choisissez « Enregistrer » puis « Nouveau ».
        </li>
        <li>
          <strong>Choisissez la zone.</strong> Tracez un cadre autour de la partie de l’écran à filmer, ou sur l’écran entier.
        </li>
        <li>
          <strong>Activez le son.</strong> Dans les versions récentes, la barre a un bouton pour votre micro et un autre pour le son du système (le
          son qui sort de l’ordinateur). S’ils n’apparaissent pas, mettez à jour l’outil dans le Microsoft Store.
        </li>
        <li>
          <strong>Cliquez sur Démarrer.</strong> La barre permet de mettre en pause et de reprendre.
        </li>
        <li>
          <strong>Cliquez sur Arrêter.</strong> L’enregistrement s’ouvre dans l’outil : vous pouvez l’enregistrer, le copier ou l’ouvrir dans
          Clipchamp pour le monter.
        </li>
      </ol>
      <p>
        <strong>Où est la vidéo :</strong> Vidéos &gt; Enregistrements d’écran, en MP4, si l’enregistrement automatique est activé. Si une vidéo a
        disparu, vérifiez dans les paramètres de l’outil que les enregistrements d’écran sont sauvegardés automatiquement ; sinon, une vidéo non
        enregistrée est perdue à la fermeture de la fenêtre.
      </p>

      <h2>Méthode 2 : la Xbox Game Bar (Windows 10 et 11)</h2>
      <p>Malgré son nom, la Game Bar enregistre n’importe quelle application, pas seulement les jeux. Sous Windows 10, c’est l’outil intégré.</p>
      <ol>
        <li>Activez-la dans les Paramètres : cherchez « Xbox Game Bar » et activez-la.</li>
        <li>Ouvrez l’application à filmer, par exemple votre navigateur.</li>
        <li>
          Appuyez sur <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys> pour démarrer.
        </li>
        <li>
          Activez ou coupez votre micro avec <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys>. Les commandes s’ouvrent avec{" "}
          <Keys>Windows</Keys> + <Keys>G</Keys>.
        </li>
        <li>
          Appuyez de nouveau sur <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>R</Keys> pour arrêter.
        </li>
      </ol>
      <p>
        <strong>Où est la vidéo :</strong> Vidéos &gt; Captures, en MP4.
      </p>
      <p>
        <strong>Le hic :</strong> la Game Bar n’enregistre qu’une fenêtre d’application à la fois, jamais le bureau ni l’Explorateur. Pour montrer
        comment vous passez d’une application à l’autre, elle ne convient pas.
      </p>

      <h2>Méthode 3 : PowerPoint (avec Microsoft Office)</h2>
      <p>PowerPoint a son propre enregistreur, qui filme aussi l’écran entier sous Windows 10 et 11.</p>
      <ol>
        <li>Ouvrez PowerPoint et allez dans Insertion &gt; Enregistrement de l’écran.</li>
        <li>Choisissez « Sélectionner une zone » et tracez-la. Le micro et le pointeur sont enregistrés par défaut.</li>
        <li>
          Cliquez sur « Enregistrer ». Pour arrêter : <Keys>Windows</Keys> + <Keys>Maj</Keys> + <Keys>Q</Keys>.
        </li>
        <li>La vidéo apparaît sur la diapositive. Clic droit, puis « Enregistrer le média sous » pour la sauvegarder en fichier vidéo.</li>
      </ol>
      <p>
        PowerPoint enregistre votre micro, mais le son de l’ordinateur demande en général des réglages audio en plus. Si vous avez besoin du son
        du système, prenez l’Outil Capture d’écran.
      </p>

      <h2>Quel outil choisir ?</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Outil</th>
              <th scope="col">Windows</th>
              <th scope="col">Enregistre</th>
              <th scope="col">Son</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Outil Capture d’écran</th>
              <td>11</td>
              <td>Une zone ou l’écran entier</td>
              <td>Micro et son du système (versions récentes)</td>
            </tr>
            <tr>
              <th scope="row">Xbox Game Bar</th>
              <td>10 et 11</td>
              <td>Une fenêtre d’application, pas le bureau</td>
              <td>Son du système, micro au choix</td>
            </tr>
            <tr>
              <th scope="row">PowerPoint</th>
              <td>10 et 11, avec Office</td>
              <td>Une zone ou l’écran entier</td>
              <td>Micro</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Si ça ne marche pas</h2>
      <ul>
        <li>
          <strong>Windows + Maj + R ne fait rien.</strong> Il faut Windows 11. Mettez à jour Windows et l’Outil Capture d’écran. Sous Windows 10,
          utilisez la Game Bar ou PowerPoint.
        </li>
        <li>
          <strong>Pas de son.</strong> Vérifiez les boutons du micro et du son du système avant de commencer, on les oublie facilement. Dans la
          Game Bar, le micro reste coupé tant que vous n’appuyez pas sur <Keys>Windows</Keys> + <Keys>Alt</Keys> + <Keys>M</Keys>.
        </li>
        <li>
          <strong>La Game Bar n’enregistre pas.</strong> Elle ne fonctionne pas sur le bureau ni dans l’Explorateur. Cliquez d’abord dans une
          fenêtre d’application.
        </li>
        <li>
          <strong>Vidéo introuvable.</strong> Regardez dans Vidéos &gt; Enregistrements d’écran (Outil Capture d’écran) ou Vidéos &gt; Captures
          (Game Bar).
        </li>
      </ul>

      <h2>Quand quelqu’un doit voir la vidéo</h2>
      <p>
        Les trois outils donnent un fichier. Pour le garder, c’est parfait ; pour l’envoyer, c’est pénible : une vidéo de dix minutes dépasse la
        taille de la plupart des pièces jointes, et l’envoi avec un lien de partage prend souvent plus de temps que l’enregistrement.
      </p>
      <p>
        En freelance, avec des clients en Europe, dont des clients francophones, je le vivais tous les jours : avec 3 h 30 à 4 h 30 de décalage, une
        courte vidéo que le client regardait le matin était bien plus simple qu’un créneau de réunion qui convienne à tous. C’est pour ça que j’ai
        créé <Link href="/fr">Showthrough</Link> : une extension Chrome qui fonctionne de la même façon sous Windows, sur Mac et sur Chromebook.
        Elle enregistre l’écran, la caméra et la voix, envoie la vidéo pendant que vous parlez, et copie un lien dès que vous arrêtez. Les vidéos
        restent dans votre propre compte Cloudflare, connecté en un clic. C’est gratuit, sans limite de vidéos ni de durée, et pour les
        commentaires ou les équipes, <Link href={PRICING}>vous payez une seule fois</Link>. Pour les autres appareils, voyez{" "}
        <Link href="/fr/blog/enregistrer-son-ecran">comment enregistrer son écran sur PC, Mac et Chrome</Link>.
      </p>

      <Faqs items={windowsFaqs} />
    </>
  ),
};

/* ---------- Mac ---------- */

const macFaqs = [
  {
    q: "Comment enregistrer son écran sur Mac ?",
    a: "Appuyez sur Maj + Cmd + 5, choisissez l’écran entier, une fenêtre ou une zone, puis cliquez sur Enregistrer. Pour arrêter, cliquez sur le bouton d’arrêt dans la barre des menus ou appuyez sur Cmd + Ctrl + Échap.",
  },
  {
    q: "Comment enregistrer l’écran du Mac avec le son ?",
    a: "Pour votre voix, choisissez un micro dans Options. Le son des applications est enregistré par l’outil intégré à partir de macOS 27, toujours dans Options. Sur les versions plus anciennes, utilisez OBS Studio, un pilote audio virtuel comme BlackHole, ou une extension Chrome qui enregistre le son de l’onglet.",
  },
  {
    q: "Où sont enregistrées les vidéos d’écran sur Mac ?",
    a: "Par défaut sur le Bureau, en .mov, sous le nom « Enregistrement de l’écran [date] à [heure] ». Vous pouvez changer le dossier dans Options.",
  },
  {
    q: "Pourquoi mon enregistrement d’écran sur Mac n’a pas de son ?",
    a: "Le plus souvent, aucun micro n’est sélectionné dans Options, ou vous vouliez enregistrer le son d’une application, ce que l’outil intégré ne fait qu’à partir de macOS 27.",
  },
  {
    q: "Comment arrêter un enregistrement d’écran sur Mac ?",
    a: "Cliquez sur le bouton d’arrêt dans la barre des menus, en haut de l’écran, ou appuyez sur Cmd + Ctrl + Échap.",
  },
];

const mac: PostFr = {
  slug: "enregistrer-son-ecran-mac",
  en: "how-to-screen-record-on-mac",
  title: "Enregistrer son écran sur Mac (avec le son)",
  metaTitle: "Enregistrer son écran sur Mac avec le son : mode d’emploi",
  description:
    "Comment enregistrer son écran sur Mac avec Maj + Cmd + 5 ou QuickTime : avec le micro et le son des applications, où trouver la vidéo et quoi faire s’il n’y a pas de son.",
  excerpt: "Enregistrer l’écran du Mac en trois secondes, avec le bon son, puis retrouver la vidéo ou la partager avec un lien.",
  published: "2026-12-03",
  updated: "2026-12-03",
  readingMinutes: 5,
  image: {
    src: "/blog/how-to-screen-record-on-mac.webp",
    alt: "Un Mac avec la barre d’enregistrement d’écran en bas de l’écran",
    width: 1600,
    height: 900,
  },
  faqs: macFaqs,
  Body: () => (
    <>
      <p>
        Tous les Mac ont un enregistreur d’écran intégré, et il démarre en trois secondes. Le seul point délicat, c’est le son : votre micro se
        règle en un clic, mais le son des applications dépend de votre version de macOS. Voici tout ce qu’il faut savoir.
      </p>

      <Hero src="/blog/how-to-screen-record-on-mac.webp" alt="Un Mac avec la barre d’enregistrement d’écran en bas de l’écran" />

      <div className="callout">
        <p>
          <strong>En bref :</strong> appuyez sur <Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>, choisissez ce que vous voulez filmer,
          sélectionnez votre micro dans « Options » et cliquez sur « Enregistrer ». Pour arrêter : <Keys>Cmd</Keys> + <Keys>Ctrl</Keys> +{" "}
          <Keys>Échap</Keys>. La vidéo est enregistrée en .mov sur le Bureau. Le son des applications est pris en charge à partir de macOS 27. Pour
          un lien plutôt qu’un fichier, <Link href="/fr">Showthrough</Link> est gratuit, sans limite de vidéos ni de durée.
        </p>
      </div>

      <p className="text-sm">
        Étapes vérifiées le 3 décembre 2026 avec{" "}
        <a href="https://support.apple.com/fr-fr/102618" {...ext}>
          la page d’assistance d’Apple
        </a>
        .
      </p>

      <h2>Méthode 1 : Maj + Cmd + 5</h2>
      <p>La méthode la plus rapide, à partir de macOS Mojave.</p>
      <ol>
        <li>
          <strong>Ouvrez la barre.</strong> Appuyez sur <Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>. Une barre apparaît en bas de
          l’écran.
        </li>
        <li>
          <strong>Choisissez quoi filmer.</strong> « Enregistrer tout l’écran », « Enregistrer la fenêtre sélectionnée » (à partir de macOS Tahoe
          26) ou « Enregistrer la partie sélectionnée ». Pour une zone, ajustez le cadre en tirant sur ses bords.
        </li>
        <li>
          <strong>Réglez le son et le reste.</strong> Dans « Options », choisissez votre micro, le son du système (à partir de macOS 27), un
          minuteur, l’affichage des clics et le dossier d’enregistrement.
        </li>
        <li>
          <strong>Cliquez sur « Enregistrer ».</strong> Pour une fenêtre, cliquez sur la fenêtre à filmer.
        </li>
        <li>
          <strong>Arrêtez.</strong> Cliquez sur le bouton d’arrêt dans la barre des menus ou appuyez sur <Keys>Cmd</Keys> + <Keys>Ctrl</Keys> +{" "}
          <Keys>Échap</Keys>. Un aperçu apparaît dans le coin : cliquez dessus pour couper le début ou la fin, sinon la vidéo est enregistrée sur
          le Bureau.
        </li>
      </ol>

      <h2>Méthode 2 : QuickTime Player</h2>
      <ol>
        <li>Ouvrez QuickTime Player depuis le dossier Applications.</li>
        <li>
          Choisissez Fichier &gt; Nouvel enregistrement de l’écran, ou appuyez sur <Keys>Ctrl</Keys> + <Keys>Cmd</Keys> + <Keys>N</Keys>.
        </li>
        <li>
          Sur les versions récentes de macOS, la même barre que dans la méthode 1 s’ouvre. Sur les plus anciennes, choisissez votre micro avec la
          flèche à côté du bouton d’enregistrement, puis lancez.
        </li>
        <li>Une fois arrêté, l’enregistrement s’ouvre dans QuickTime, où vous pouvez le raccourcir avant de l’enregistrer.</li>
      </ol>

      <h2>Enregistrer le son des applications (son du système)</h2>
      <p>
        Pour votre voix, c’est simple : choisissez un micro dans « Options ». Pour le son que joue le Mac, par exemple une vidéo, un onglet du
        navigateur ou un appel, tout dépend de votre version :
      </p>
      <ul>
        <li>
          <strong>macOS 27 ou plus récent :</strong> dans la barre de <Keys>Maj</Keys> + <Keys>Cmd</Keys> + <Keys>5</Keys>, activez le son du
          système dans « Options ». Il s’enregistre en même temps que le micro.
        </li>
        <li>
          <strong>Versions plus anciennes :</strong> les outils intégrés n’enregistrent que le micro. Trois solutions :
          <ul>
            <li>
              <strong>OBS Studio :</strong> gratuit, enregistre le son des applications sur les versions récentes de macOS, mais demande un peu de
              configuration.
            </li>
            <li>
              <strong>BlackHole :</strong> un pilote audio virtuel gratuit qui envoie le son du Mac dans l’enregistrement. Il se règle dans
              l’application « Configuration audio et MIDI ».
            </li>
            <li>
              <strong>Une extension Chrome qui enregistre le son de l’onglet :</strong> si le son vient d’un onglet du navigateur, un enregistreur
              comme Showthrough enregistre le son de l’onglet et votre voix, sans rien régler.
            </li>
          </ul>
        </li>
      </ul>

      <h2>Quelle méthode choisir ?</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Méthode</th>
              <th scope="col">Prix</th>
              <th scope="col">Son des applications</th>
              <th scope="col">Résultat</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Maj + Cmd + 5</th>
              <td>Gratuit</td>
              <td>À partir de macOS 27</td>
              <td>Un fichier .mov</td>
            </tr>
            <tr>
              <th scope="row">QuickTime Player</th>
              <td>Gratuit</td>
              <td>Micro seulement</td>
              <td>Un fichier .mov, facile à raccourcir</td>
            </tr>
            <tr>
              <th scope="row">OBS Studio</th>
              <td>Gratuit</td>
              <td>Oui</td>
              <td>Un fichier, avec un contrôle total</td>
            </tr>
            <tr>
              <th scope="row">Showthrough (Chrome)</th>
              <td>Gratuit, sans limite</td>
              <td>Son de l’onglet</td>
              <td>Un lien dès que vous arrêtez</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Si ça ne marche pas</h2>
      <ul>
        <li>
          <strong>Pas de son.</strong> Vérifiez dans « Options » qu’un micro est sélectionné. Pour le son des applications, vérifiez votre version
          de macOS (voir plus haut).
        </li>
        <li>
          <strong>Une application demande une autorisation ou n’enregistre que du noir.</strong> Ouvrez Réglages Système &gt; Confidentialité et
          sécurité &gt; Enregistrement de l’écran et de l’audio système, et autorisez l’application.
        </li>
        <li>
          <strong>Une fenêtre reste noire.</strong> Certaines applications, comme l’app Apple TV, empêchent l’enregistrement de leurs fenêtres.
        </li>
        <li>
          <strong>Vidéo introuvable.</strong> Cherchez « Enregistrement de l’écran [date] à [heure].mov » sur le Bureau, ou regardez le dossier
          choisi dans « Options ».
        </li>
        <li>
          <strong>Fichier trop lourd pour être envoyé.</strong> Filmez une zone plus petite, ou envoyez un lien plutôt qu’un fichier.
        </li>
      </ul>

      <h2>À envoyer ? Un lien plutôt qu’un fichier</h2>
      <p>
        Quelques minutes d’enregistrement d’écran sur Mac pèsent vite plusieurs centaines de mégaoctets, trop pour la plupart des e-mails. Quand
        vous voulez montrer quelque chose à un client ou à votre équipe, un enregistreur qui donne un lien vous évite l’envoi.
      </p>
      <p>
        En freelance, avec des clients en Europe, dont des clients francophones, je travaillais comme ça : au lieu de chercher un créneau de
        réunion avec 3 h 30 à 4 h 30 de décalage, j’enregistrais une vidéo et j’envoyais le lien. Le client la regardait quand ça lui convenait.
      </p>
      <p>
        <Link href="/fr">Showthrough</Link> est l’outil que j’ai créé : une extension Chrome qui enregistre l’écran, une fenêtre ou un onglet avec
        la caméra et la voix, et copie un lien dès que vous arrêtez. Je travaille moi-même sur un MacBook, et c’est avec Showthrough que j’enregistre
        toutes mes vidéos de travail. Pas de limite de vidéos ni de durée, vos destinataires regardent dans le
        navigateur, et c’est gratuit. Pour les fonctions en plus, comme l’éditeur et les sous-titres par IA,{" "}
        <Link href={PRICING}>vous payez une seule fois</Link>. Pour des démos montées avec soin, les outils intégrés plus un logiciel de montage restent meilleurs. D’autres outils sont
        comparés dans <Link href="/fr/blog/meilleurs-enregistreurs-ecran-gratuits">les meilleurs enregistreurs d’écran gratuits</Link>, et pour
        Windows, voyez <Link href="/fr/blog/enregistrer-son-ecran-windows">enregistrer son écran sur PC Windows 11 et 10</Link>.
      </p>

      <Faqs items={macFaqs} />
    </>
  ),
};

/* ---------- Communication asynchrone ---------- */

const asyncFaqs = [
  {
    q: "Qu’est-ce que la communication asynchrone ?",
    a: "La communication asynchrone désigne tout message qui n’attend pas de réponse immédiate. Vous l’envoyez quand cela vous convient, et l’autre personne le lit, le regarde et répond quand cela lui convient. Les e-mails, les vidéos enregistrées, les documents partagés et les commentaires sont asynchrones.",
  },
  {
    q: "Quel est un exemple de communication asynchrone ?",
    a: "Une vidéo d’écran de deux minutes qui montre à un client les modifications de son site, envoyée par lien au lieu de fixer un rendez-vous. Autres exemples : un point quotidien écrit, des commentaires dans un document ou une revue de code.",
  },
  {
    q: "Quelle est la différence entre communication synchrone et asynchrone ?",
    a: "La communication synchrone se fait en direct, tout le monde est présent en même temps, comme en réunion ou au téléphone. La communication asynchrone suit le rythme de chacun : e-mail, vidéo enregistrée, document.",
  },
  {
    q: "Slack ou Teams, c’est synchrone ou asynchrone ?",
    a: "Les deux. C’est asynchrone quand on répond dans des fils de discussion à son rythme, synchrone quand tout le monde doit répondre en quelques minutes.",
  },
  {
    q: "Quand une réunion vaut-elle mieux que l’asynchrone ?",
    a: "Pour un problème urgent, un sujet qui tourne en rond depuis plusieurs échanges, une conversation délicate, ou quand vous rencontrez quelqu’un pour la première fois.",
  },
];

const asynchrone: PostFr = {
  slug: "communication-asynchrone",
  en: "async-communication",
  title: "Communication asynchrone : définition, exemples et comment la réussir en équipe",
  metaTitle: "Communication asynchrone : définition et exemples",
  description:
    "La communication asynchrone expliquée simplement : définition, différence avec le synchrone, exemples pour les équipes à distance et les freelances, et quand une réunion reste préférable.",
  excerpt: "Ce que veut dire communication asynchrone, en quoi elle diffère des réunions, des exemples concrets et les règles pour qu’elle marche en équipe.",
  published: "2026-12-02",
  updated: "2026-12-02",
  readingMinutes: 7,
  image: {
    src: "/blog/async-kommunikation.webp",
    alt: "Trois messages avec des horloges du matin, de l’après-midi et du soir, dont un avec une vidéo, pour illustrer la communication asynchrone",
    width: 1600,
    height: 900,
  },
  faqs: asyncFaqs,
  Body: () => (
    <>
      <p>
        La communication asynchrone est ce qui fait fonctionner le bon travail à distance. Au lieu de réunir tout le monde, vous envoyez un message,
        un document ou une courte vidéo, et chacun répond quand il est disponible. Voici ce que cela veut dire, quand c’est mieux qu’une réunion, et
        comment la réussir en équipe.
      </p>

      <Hero src="/blog/async-kommunikation.webp" alt="Trois messages avec des horloges du matin, de l’après-midi et du soir, dont un avec une vidéo, pour illustrer la communication asynchrone" />

      <div className="callout">
        <p>
          <strong>En bref :</strong> la communication asynchrone, c’est tout message qui n’attend pas de réponse immédiate. Vous l’envoyez quand cela
          vous convient, l’autre réagit quand cela lui convient. E-mails, vidéos enregistrées, documents partagés et commentaires sont{" "}
          <strong>asynchrones</strong>. Réunions, appels et chats en direct sont <strong>synchrones</strong> : tout le monde doit être là en même
          temps.
        </p>
      </div>

      <h2>Asynchrone ou synchrone ?</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Asynchrone</th>
              <th scope="col">Synchrone</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Exemples</th>
              <td>E-mail, vidéos enregistrées, documents, commentaires, tableaux de projet</td>
              <td>Réunions, visioconférences, appels, chat en direct</td>
            </tr>
            <tr>
              <th scope="row">Quand on répond</th>
              <td>Quand on peut, souvent dans les heures qui suivent</td>
              <td>Tout de suite</td>
            </tr>
            <tr>
              <th scope="row">Idéal pour</th>
              <td>Mises à jour, relectures, retours, décisions qui peuvent attendre un jour</td>
              <td>Urgences, brainstorming, conversations délicates</td>
            </tr>
            <tr>
              <th scope="row">Inconvénient</th>
              <td>Échanges plus lents ; demande d’être clair</td>
              <td>Coupe la concentration ; difficile avec un décalage horaire</td>
            </tr>
            <tr>
              <th scope="row">Laisse une trace</th>
              <td>Oui, automatiquement</td>
              <td>Seulement avec un compte rendu ou un enregistrement</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Des exemples au travail</h2>
      <ul>
        <li>
          <strong>Une vidéo plutôt qu’une réunion.</strong> Deux minutes pour montrer une maquette, un bug ou une fonctionnalité terminée, puis
          envoyer le lien.
        </li>
        <li>
          <strong>Un point quotidien écrit.</strong> Chacun écrit ce qu’il a fait, ce qu’il fait ensuite et ce qui le bloque, au lieu d’un appel
          quotidien.
        </li>
        <li>
          <strong>Des commentaires dans un document.</strong> Une proposition est relue directement dans le document, chacun à son rythme.
        </li>
        <li>
          <strong>La revue de code.</strong> Les développeurs commentent une pull request au lieu de la relire ensemble en direct.
        </li>
        <li>
          <strong>Une mise à jour client.</strong> Un court enregistrement de l’avancement de la semaine, que le client regarde en ouvrant sa boîte
          mail.
        </li>
      </ul>

      <h2>Pourquoi les équipes passent à l’asynchrone</h2>
      <ul>
        <li>
          <strong>Moins d’interruptions.</strong> De longues plages de travail concentré au lieu d’une journée hachée par les appels.
        </li>
        <li>
          <strong>Le décalage horaire ne compte plus.</strong> Personne ne doit rejoindre une réunion à 23 h pour une mise à jour de cinq minutes.
        </li>
        <li>
          <strong>De meilleures réponses.</strong> On répond après avoir réfléchi, pas à chaud.
        </li>
        <li>
          <strong>Tout reste consultable.</strong> Décisions et explications restent faciles à retrouver ; les nouveaux se mettent à jour seuls.
        </li>
      </ul>
      <p>
        GitLab, entièrement en télétravail, a fait de l’asynchrone sa règle par défaut et explique comment dans son{" "}
        <a href="https://handbook.gitlab.com/handbook/company/culture/all-remote/asynchronous/" {...ext}>
          guide public sur la communication asynchrone
        </a>{" "}
        (en anglais), l’un des plus complets sur le sujet.
      </p>

      <h2>Quand une réunion reste préférable</h2>
      <p>L’asynchrone est un réflexe, pas une règle. Passez à un appel quand :</p>
      <ul>
        <li>c’est urgent, ou quelque chose est cassé en ce moment ;</li>
        <li>un sujet a fait trois allers-retours sans avancer ;</li>
        <li>vous faites un brainstorming ou prenez une grande décision avec beaucoup d’avis ;</li>
        <li>la conversation est délicate, comme un retour sur le travail de quelqu’un ou un problème client sensible ;</li>
        <li>vous rencontrez quelqu’un pour la première fois et devez créer la confiance.</li>
      </ul>

      <h2>L’asynchrone quand on est freelance</h2>
      <p>
        J’ai travaillé cinq ans en freelance depuis Delhi, avec des clients en Europe, dont des clients francophones. Avec 3 h 30 à 4 h 30 de
        décalage, trouver un créneau de réunion qui convienne aux deux était à chaque fois un petit projet. Et les clients voulaient sans arrêt de
        petites mises à jour : une modification, un bug corrigé, l’état du projet. Le choix était souvent : un appel pour deux minutes de mise à jour,
        ou un message aussi long qu’un article.
      </p>
      <p>
        Une courte vidéo d’écran réglait les deux problèmes. Le client voit exactement ce qui a changé, entend pourquoi, et regarde au début de sa
        journée. Je garde ma concentration, et il reste une trace de ce qu’on a décidé. Voici les mises à jour que j’enverrais toujours en
        asynchrone :
      </p>
      <ul>
        <li>
          <strong>Points quotidiens ou hebdomadaires :</strong> ce qui est fait, ce qui vient ensuite, ce dont j’ai besoin du client.
        </li>
        <li>
          <strong>Revues de maquettes et de sites :</strong> parcourir la page et expliquer chaque choix.
        </li>
        <li>
          <strong>Passations :</strong> comment modifier le site, où se trouve quoi, que faire si quelque chose casse.
        </li>
        <li>
          <strong>Signalements de bugs :</strong> montrer le problème plutôt que le décrire.
        </li>
      </ul>

      <h2>Comment réussir la communication asynchrone</h2>
      <ol>
        <li>
          <strong>Donnez tout le contexte.</strong> Écrivez ou parlez comme si l’autre ne savait rien de la dernière conversation. Mettez le lien
          vers le document, la maquette ou le ticket.
        </li>
        <li>
          <strong>Commencez par la demande.</strong> Dites d’abord ce qu’il vous faut : une décision, un retour, ou rien (simple information).
        </li>
        <li>
          <strong>Fixez une échéance.</strong> « Peux-tu répondre d’ici jeudi ? » évite que l’asynchrone devienne une attente sans fin.
        </li>
        <li>
          <strong>Gardez les vidéos courtes.</strong> Deux à cinq minutes, un sujet par vidéo. S’il en faut vingt, il faut peut-être une réunion.
        </li>
        <li>
          <strong>Montrez plutôt que d’expliquer.</strong> Une vidéo d’écran vaut mieux que trois paragraphes sur où cliquer.
        </li>
        <li>
          <strong>Convenez de délais de réponse.</strong> Par exemple : messages dans la journée de travail, urgences par téléphone.
        </li>
      </ol>

      <h3>Un point quotidien asynchrone tout simple</h3>
      <p>Chaque jour à la même heure, par écrit ou en vidéo d’une minute :</p>
      <ul>
        <li>
          <strong>Fait :</strong> ce que j’ai terminé depuis hier
        </li>
        <li>
          <strong>Ensuite :</strong> ce sur quoi je travaille aujourd’hui
        </li>
        <li>
          <strong>Bloqué :</strong> ce dont j’ai besoin, de qui, et pour quand
        </li>
      </ul>

      <h2>Les outils de la communication asynchrone</h2>
      <ul>
        <li>
          <strong>L’écrit :</strong> e-mail, fils de discussion dans Slack ou Teams, documents partagés comme Google Docs ou Notion.
        </li>
        <li>
          <strong>Le suivi de projet :</strong> tableaux et outils de tickets comme Trello, Linear ou Jira, où l’état du travail est visible.
        </li>
        <li>
          <strong>La vidéo :</strong> des enregistreurs d’écran qui donnent un lien, pour montrer au lieu d’écrire.
        </li>
      </ul>
      <p>
        Pour la vidéo, j’ai créé <Link href="/fr">Showthrough</Link> : une extension Chrome qui enregistre votre écran, votre caméra et votre voix,
        et copie le lien dès que vous arrêtez. C’est gratuit, sans limite de vidéos ni de durée, et vos vidéos restent dans votre propre compte
        Cloudflare. Pour les commentaires au moment précis de la vidéo et pour les équipes, <Link href={PRICING}>vous payez une seule fois</Link>.
        Pour apprendre à enregistrer, voyez <Link href="/fr/blog/enregistrer-son-ecran">comment enregistrer son écran sur PC, Mac et Chrome</Link>.
      </p>

      <Faqs items={asyncFaqs} />
    </>
  ),
};

export const postsFr: PostFr[] = [hub, gratuits, windows, mac, asynchrone];

export function getPostFr(slug: string) {
  return postsFr.find((p) => p.slug === slug);
}

// Keep the hreflang map in step with the posts.
for (const post of postsFr) {
  if (post.en && blogTwinsFrToEn[post.slug] !== post.en) throw new Error(`Add ${post.en} → ${post.slug} to blogTwinsFr in lib/i18n/blog-map.ts`);
}
