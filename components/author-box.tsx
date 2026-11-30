import Link from "next/link";
import { author } from "@/lib/author";

const de = {
  label: "Über den Autor",
  by: "Geschrieben von",
  short:
    "Indie-Entwickler aus Delhi und Gründer von Showthrough. Ich habe fünf Jahre als Freelancer in Design und Frontend-Entwicklung gearbeitet, meinen Kunden fast täglich Video-Updates geschickt und Showthrough gebaut, um das günstiger und einfacher zu machen.",
  more: "Mehr über mich (Englisch)",
};

const fr = {
  label: "À propos de l’auteur",
  by: "Écrit par",
  short:
    "Développeur indépendant basé à Delhi et fondateur de Showthrough. J’ai travaillé cinq ans en freelance en design et développement front-end, envoyé des mises à jour vidéo à mes clients presque chaque jour, et créé Showthrough pour rendre cela plus simple et moins cher.",
  more: "En savoir plus sur moi (en anglais)",
};

// "About the author" box at the end of blog posts. German and French posts pass their locale.
export function AuthorBox({ locale = "en" }: { locale?: "en" | "de" | "fr" } = {}) {
  const t = locale === "de" ? de : locale === "fr" ? fr : { label: "About the author", by: "Written by", short: author.short, more: "More about me" };
  return (
    <aside aria-label={t.label} className="mt-14 flex gap-5 rounded-[24px] border border-line bg-surface p-6 sm:p-7">
      <span
        aria-hidden
        className="grid size-14 shrink-0 place-items-center rounded-full bg-text text-[17px] font-semibold text-canvas"
      >
        {author.initials}
      </span>
      <div>
        <p className="text-sm text-muted">{t.by}</p>
        <p className="mt-0.5 text-[18px] font-semibold">
          <Link href={author.path} className="hover:underline">
            {author.name}
          </Link>
        </p>
        <p className="mt-2 leading-relaxed text-muted">{t.short}</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href={author.path} className="font-medium underline underline-offset-2 hover:text-muted">
            {t.more}
          </Link>
          {author.profiles.map((p) => (
            <a key={p.href} href={p.href} target="_blank" rel="noopener noreferrer me" className="text-muted hover:text-text">
              {p.label}
            </a>
          ))}
        </p>
      </div>
    </aside>
  );
}
