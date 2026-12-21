"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import { Sidebar } from "@/components/layout/sidebar";
import type { Plan } from "@/lib/plan";

/**
 * Tiroir de navigation mobile. Les utilisateurs cibles sont majoritairement sur
 * téléphone : la navigation complète doit rester atteignable en une frappe, et
 * c'est exactement la même sidebar qu'en desktop — pas une version réduite.
 */
export function MobileNav({
  user,
  plan,
  canSignOut = false,
}: {
  user: { name: string; email: string };
  plan: Plan;
  canSignOut?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  /**
   * Fermeture sur changement d'URL, et non au clic.
   *
   * Next enveloppe la navigation d'un <Link> dans une transition React : un
   * `setOpen(false)` déclenché depuis le gestionnaire de clic est happé par
   * cette transition et reste en attente jusqu'à la fin du rendu — le tiroir
   * restait donc ouvert par-dessus la nouvelle page. Réagir à l'URL ferme aussi
   * le tiroir sur un retour arrière ou une redirection.
   *
   * La comparaison se fait pendant le rendu, pas dans un effet : l'effet
   * dessinait d'abord la nouvelle page sous le tiroir encore ouvert.
   */
  const [cheminAvant, setCheminAvant] = React.useState(pathname);
  if (pathname !== cheminAvant) {
    setCheminAvant(pathname);
    setOpen(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:hidden"
        aria-label="Ouvrir la navigation"
      >
        <Menu className="size-5" aria-hidden />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-overlay-in bg-foreground/20 lg:hidden" />
        <Dialog.Content className="shadow-raised fixed inset-y-0 left-0 z-50 w-72 animate-fade-in bg-sidebar lg:hidden">
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <Dialog.Description className="sr-only">
            Navigation principale de l&apos;application
          </Dialog.Description>
          <Sidebar
            user={user}
            plan={plan}
            canSignOut={canSignOut}
            onNavigate={() => setOpen(false)}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
