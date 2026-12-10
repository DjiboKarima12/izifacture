import Link from "next/link";

import { Logo } from "@/components/layout/logo";

/** Les trois pages légales, liées entre elles et depuis la vitrine. */
export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/conditions", label: "Conditions d'utilisation" },
] as const;

/** Mise à jour affichée en tête de chaque page légale. */
export const LEGAL_UPDATED = "10 décembre 2026";

/**
 * Gabarit des pages légales : un texte à lire, rien d'autre.
 *
 * Colonne étroite (≈ 70 caractères par ligne) et typographie posée par des
 * sélecteurs descendants plutôt que des classes sur chaque paragraphe : le
 * contenu de chaque page reste du simple HTML sémantique, facile à relire et
 * à corriger.
 */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo />
          </Link>
          <Link
            href="/login"
            className="rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Se connecter
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[760px] px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Mise à jour : {LEGAL_UPDATED}</p>

        <div className="mt-8 space-y-4 text-[0.95rem] leading-relaxed [&_a:focus-visible]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-ring [&_a]:rounded-md [&_a]:font-medium [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:pl-1 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          {children}
        </div>
      </main>

      <footer className="border-t border-border">
        <nav
          aria-label="Pages légales"
          className="mx-auto flex max-w-[760px] flex-wrap gap-x-5 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-6"
        >
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}
