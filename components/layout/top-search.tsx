"use client";

import { usePathname } from "next/navigation";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

/**
 * Recherche globale de la barre supérieure.
 *
 * La cible dépend de la page courante : depuis Clients on cherche un client,
 * pas une facture. Le formulaire est un GET vers la page elle-même, donc il
 * fonctionne sans JavaScript — ce qui compte sur les connexions visées.
 */
const TARGETS = [
  {
    prefix: "/clients",
    action: "/clients",
    placeholder: "Rechercher un client…",
    label: "Rechercher un client",
  },
  {
    prefix: "/quotes",
    action: "/quotes",
    placeholder: "Rechercher un devis…",
    label: "Rechercher un devis",
  },
  {
    prefix: "/payments",
    action: "/payments",
    placeholder: "Rechercher un encaissement…",
    label: "Rechercher un encaissement",
  },
] as const;

const DEFAULT_TARGET = {
  action: "/invoices",
  placeholder: "Rechercher une facture…",
  label: "Rechercher une facture",
};

export function TopSearch() {
  const pathname = usePathname();
  const target = TARGETS.find((entry) => pathname.startsWith(entry.prefix)) ?? DEFAULT_TARGET;

  /**
   * Sur téléphone, à côté du logo et du badge, le champ n'avait que quelques
   * pixels et affichait « Re… ». Il s'y réduit donc à une loupe carrée ; le
   * toucher lui donne le focus, et `focus-within` l'étale alors sur toute la
   * barre (l'en-tête, collant, sert de repère).
   * Replié, il perd sa marge intérieure : 36 px de marge dans 36 px de large
   * le faisaient déborder. Pur CSS : il marche sans
   * JavaScript, comme le formulaire. Dès `sm`, le champ normal revient.
   */
  return (
    <form
      action={target.action}
      className="relative w-9 focus-within:absolute focus-within:inset-x-4 focus-within:top-1/2 focus-within:z-10 focus-within:w-auto focus-within:-translate-y-1/2 sm:w-full sm:max-w-xs sm:focus-within:static sm:focus-within:w-full sm:focus-within:translate-y-0"
    >
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground sm:left-3"
        aria-hidden
      />
      <Input
        // Remonte le champ à chaque changement de page : une recherche de
        // facture ne doit pas rester affichée sur la page Clients.
        key={target.action}
        name="q"
        type="search"
        placeholder={target.placeholder}
        aria-label={target.label}
        className="h-9 cursor-pointer rounded-lg px-0 placeholder:text-transparent focus:cursor-text focus:pl-9 focus:pr-3 focus:placeholder:text-muted-foreground sm:cursor-text sm:pl-9 sm:pr-3 sm:placeholder:text-muted-foreground"
      />
    </form>
  );
}
