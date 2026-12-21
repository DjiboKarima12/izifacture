"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  ACCENT_LABELS,
  ACCENTS,
  APPEARANCE_KEY,
  DEFAULT_APPEARANCE,
  FONT_DESCRIPTIONS,
  FONT_LABELS,
  FONTS,
  parseAppearance,
  SCALE_LABELS,
  serializeAppearance,
  TEXT_SCALES,
  THEME_DESCRIPTIONS,
  THEME_LABELS,
  THEMES,
  type Appearance,
} from "@/lib/appearance";

/**
 * Ce qui est enregistré sur l'appareil, lu comme une source externe.
 *
 * L'instantané est la chaîne brute — stable d'un rendu à l'autre, condition de
 * `useSyncExternalStore`. Côté serveur, rien à lire : les réglages par défaut,
 * comme l'ancien premier rendu. `enMemoire` prend le relais quand le stockage
 * est refusé (navigation privée) : le réglage tient alors jusqu'à la fermeture.
 */
let enMemoire: string | null = null;
const abonnes = new Set<() => void>();

function suivreLesReglages(prevenir: () => void) {
  abonnes.add(prevenir);
  window.addEventListener("storage", prevenir);
  return () => {
    abonnes.delete(prevenir);
    window.removeEventListener("storage", prevenir);
  };
}
function lireLesReglages(): string | null {
  try {
    return window.localStorage.getItem(APPEARANCE_KEY) ?? enMemoire;
  } catch {
    return enMemoire;
  }
}
const rienCoteServeur = () => null;

/**
 * Pose l'apparence sur la page. Hors du composant : c'est une écriture dans le
 * document, pas un état React.
 */
function poserSurLaPage(suivant: Appearance) {
  const racine = document.documentElement;

  /**
   * « Sable » est la palette de base : elle vit dans `:root`, sans attribut.
   * Poser `data-theme="sable"` ne correspondrait à aucune règle et laisserait
   * l'écran sur les couleurs précédentes.
   */
  if (suivant.theme === "sable") delete racine.dataset.theme;
  else racine.dataset.theme = suivant.theme;

  // Même règle pour l'accent et la police : la valeur d'origine vit dans
  // `:root`, lui poser un attribut ne correspondrait à aucune règle CSS.
  if (suivant.accent === "vert") delete racine.dataset.accent;
  else racine.dataset.accent = suivant.accent;

  if (suivant.font === "inter") delete racine.dataset.font;
  else racine.dataset.font = suivant.font;

  // 100 % = pas de style du tout : on laisse la feuille décider plutôt que de
  // figer une valeur qui deviendrait fausse si la base changeait.
  racine.style.fontSize = suivant.textScale === 100 ? "" : `${suivant.textScale}%`;
}

function enregistrer(suivant: Appearance) {
  enMemoire = serializeAppearance(suivant);
  try {
    window.localStorage.setItem(APPEARANCE_KEY, enMemoire);
  } catch {
    // Navigation privée : le réglage tient jusqu'à la fermeture, et c'est tout
    // ce qu'on peut promettre.
  }
  // L'événement « storage » ne prévient que les AUTRES onglets.
  abonnes.forEach((prevenir) => prevenir());
}

/**
 * Réglages d'affichage : palette et taille de texte.
 *
 * TOUT S'APPLIQUE IMMÉDIATEMENT, sans bouton « Enregistrer ». On choisit une
 * apparence en la regardant ; demander une validation obligerait à valider pour
 * voir, puis à revenir en arrière si ça ne plaît pas.
 *
 * Le réglage est PAR APPAREIL — stocké localement, pas sur le compte. C'est un
 * confort de lecture qui dépend de l'écran : le même utilisateur veut souvent du
 * plus gros sur son téléphone au soleil que sur son ordinateur.
 */
export function AppearancePanel() {
  // Le script du layout racine a déjà posé le bon affichage avant le premier
  // rendu : on se contente ici de refléter ce qui est enregistré.
  const brut = React.useSyncExternalStore(suivreLesReglages, lireLesReglages, rienCoteServeur);
  const appearance = React.useMemo(
    () => (brut === null ? DEFAULT_APPEARANCE : parseAppearance(brut)),
    [brut],
  );

  const appliquer = (patch: Partial<Appearance>) => {
    const suivant = { ...appearance, ...patch };
    poserSurLaPage(suivant);
    enregistrer(suivant);
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <h2 className="text-base font-semibold">Apparence</h2>
        <p className="text-sm text-muted-foreground">
          Réglages de cet appareil. Ils ne changent rien pour vos collègues ni sur vos factures.
        </p>
      </CardHeader>

      <CardContent className="space-y-6 pb-6">
        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Couleurs
          </legend>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {THEMES.map((theme) => {
              const actif = appearance.theme === theme;
              return (
                <button
                  key={theme}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => appliquer({ theme })}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    actif ? "border-interactive bg-accent" : "border-border hover:bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                      actif ? "border-interactive bg-interactive" : "border-input",
                    )}
                    aria-hidden
                  >
                    {actif ? <Check className="size-3 text-interactive-foreground" /> : null}
                  </span>

                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{THEME_LABELS[theme]}</span>
                    <span className="block text-xs text-muted-foreground">
                      {THEME_DESCRIPTIONS[theme]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Couleur d&apos;action
          </legend>
          <p className="mt-1 text-xs text-muted-foreground">
            Boutons, liens et sélections. Les couleurs de statut — payée, en retard — ne changent
            pas : elles portent du sens, pas du goût.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {ACCENTS.map((accent) => {
              const actif = appearance.accent === accent;
              return (
                <button
                  key={accent}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => appliquer({ accent })}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    actif ? "border-interactive bg-accent" : "border-border hover:bg-secondary",
                  )}
                >
                  {/*
                    La pastille porte l'accent RÉEL via `data-accent` : elle
                    montre la couleur telle qu'elle s'appliquera, plutôt qu'un
                    échantillon codé à part qui finirait par en diverger.
                  */}
                  <span
                    data-accent={accent === "vert" ? undefined : accent}
                    className="size-4 shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                  {ACCENT_LABELS[accent]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Police
          </legend>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {FONTS.map((font) => {
              const actif = appearance.font === font;
              return (
                <button
                  key={font}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => appliquer({ font })}
                  className={cn(
                    "rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    actif ? "border-interactive bg-accent" : "border-border hover:bg-secondary",
                  )}
                >
                  {/* Chaque libellé est écrit DANS sa police : on choisit une
                      police en la lisant, pas en lisant son nom. */}
                  <span data-font={font === "inter" ? undefined : font} className="block">
                    <span className="block font-sans text-sm font-medium">{FONT_LABELS[font]}</span>
                    <span className="block font-sans text-xs text-muted-foreground">
                      {FONT_DESCRIPTIONS[font]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            Le reçu garde sa chasse fixe : c&apos;est elle qui aligne les montants, et ce que
            l&apos;œil reconnaît comme un ticket.
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Taille du texte
          </legend>

          <div className="mt-3 flex flex-wrap gap-2">
            {TEXT_SCALES.map((scale) => {
              const actif = appearance.textScale === scale;
              return (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => appliquer({ textScale: scale })}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    actif
                      ? "border-interactive bg-accent text-accent-foreground"
                      : "border-border hover:bg-secondary",
                  )}
                >
                  {SCALE_LABELS[scale]}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            Agrandit aussi les champs et les boutons : un texte plus grand dans des boîtes
            inchangées déborderait.
          </p>
        </fieldset>
      </CardContent>
    </Card>
  );
}
