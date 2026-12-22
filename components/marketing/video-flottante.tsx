"use client";

import * as React from "react";
import { X } from "lucide-react";

/**
 * La vidéo de présentation, en petit lecteur fixé en bas à droite de la
 * vitrine : elle reste à portée pendant tout le défilement.
 *
 * - `preload="none"` : rien n'est téléchargé avant le clic sur lecture ; seule
 *   l'affiche (20 Ko) s'affiche. Sur une connexion lente, la page reste aussi
 *   légère qu'avant.
 * - La croix la retire jusqu'au prochain chargement de la page.
 * - Si la carte « Installer MaMaFacture » occupe le même coin, le lecteur se
 *   pose au-dessus d'elle au lieu de la recouvrir ; derrière une fenêtre
 *   modale (Radix pose `data-scroll-locked` sur <body>), il s'efface.
 * - Les sous-titres servent à qui regarde sans le son, et aux lecteurs
 *   d'écran ; le bouton plein écran du lecteur l'agrandit.
 */
export function VideoFlottante() {
  const [fermee, setFermee] = React.useState(false);
  const video = React.useRef<HTMLVideoElement>(null);

  if (fermee) return null;

  const fermer = () => {
    video.current?.pause();
    setFermee(true);
  };

  return (
    <aside
      aria-label="Vidéo de présentation"
      className="fixed bottom-4 right-4 z-40 w-44 animate-fade-in overflow-hidden rounded-xl border border-border bg-card shadow-raised sm:bottom-6 sm:right-6 sm:w-80 [body:has([data-install-card])_&]:bottom-[200px] sm:[body:has([data-install-card])_&]:bottom-[200px] [body[data-scroll-locked]_&]:hidden print:hidden"
    >
      <video
        ref={video}
        controls
        playsInline
        preload="none"
        poster="/video/mamafacture-presentation.jpg"
        width={1280}
        height={720}
        className="block aspect-video h-auto w-full bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <source src="/video/mamafacture-presentation.mp4" type="video/mp4" />
        <track
          kind="captions"
          src="/video/mamafacture-presentation.vtt"
          srcLang="fr"
          label="Français"
        />
        Votre navigateur ne lit pas la vidéo.
      </video>

      <button
        type="button"
        onClick={fermer}
        aria-label="Fermer la vidéo"
        className="absolute right-1.5 top-1.5 rounded-md bg-sidebar/80 p-1 text-sidebar-foreground transition-colors hover:bg-sidebar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" aria-hidden />
      </button>
    </aside>
  );
}
