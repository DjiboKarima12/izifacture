import Link from "next/link";

import { PlanReminderBanner } from "@/components/billing/plan-reminder-banner";
import { TrialEndedDialog } from "@/components/billing/trial-ended-dialog";
import { Logo } from "@/components/layout/logo";
import { NewsDialog } from "@/components/layout/news-dialog";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PlanBadge } from "@/components/layout/plan-badge";
import { Sidebar } from "@/components/layout/sidebar";
import { TopSearch } from "@/components/layout/top-search";
import { getSession } from "@/lib/auth/session";
import { repositories } from "@/lib/data";
import { planOf, planReminder, trialState } from "@/lib/plan";
import { supabaseDataEnabled } from "@/lib/supabase/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // À l'étape 4, la redirection vers /login se posera ici — dans le layout
  // serveur, pas dans le middleware (cf. CVE-2025-29927).
  const session = await getSession();

  /**
   * Le plan est relu à chaque rendu de page plutôt que porté par la session : un
   * abonnement activé pendant que l'application est ouverte doit se voir tout de
   * suite, sans reconnexion — c'est la même règle que la barrière du quota.
   */
  const subscription = await repositories.organizations.getSubscription(session.orgId);
  const plan = planOf(subscription);
  // Hors premium actif, l'essai écoulé (ou le premium échu) ouvre la fenêtre
  // qui propose l'abonnement. Elle informe ; la barrière est dans assertCanIssue.
  const termine = plan === "free" && trialState(session.organization.createdAt).expired;
  // Quelques jours avant l'échéance, un bandeau prévient : la fenêtre de fin ne
  // doit pas être le premier signe que l'accès s'arrête.
  const reminder = planReminder(subscription, session.organization.createdAt);
  const canSignOut = supabaseDataEnabled();

  return (
    <div className="min-h-screen bg-surface">
      {/* `print:hidden` : la feuille imprimée ne doit contenir que le document. */}
      <aside
        aria-label="Menu de l'application"
        className="fixed inset-y-0 left-0 z-40 hidden w-[236px] bg-sidebar lg:block print:hidden"
      >
        <Sidebar user={session.user} plan={plan} canSignOut={canSignOut} />
      </aside>

      <div className="lg:pl-[236px] print:pl-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6 print:hidden">
          <MobileNav user={session.user} plan={plan} canSignOut={canSignOut} />

          {/* La marque n'apparaît ici qu'en mobile : ailleurs elle est dans la
              barre latérale, et la répéter volerait la place du reste. */}
          <Link href="/dashboard" className="lg:hidden">
            <Logo />
          </Link>
          <PlanBadge plan={plan} className="lg:hidden" />

          {/*
            Rien d'autre que la recherche ici. L'aide et la déconnexion vivent
            déjà dans la barre latérale, et l'adresse du compte y figure en
            entier — la répéter en haut donnait « karimadjibo6… », un libellé
            tronqué qui n'apprend rien et prend la place de la recherche.
          */}
          <div className="ml-auto flex items-center">
            <TopSearch />
          </div>
        </header>

        {reminder ? <PlanReminderBanner reminder={reminder} /> : null}
        {/* La zone principale déclarée : un lecteur d'écran y saute d'un geste,
            sans repasser par le menu et la barre du haut. */}
        <main>{children}</main>
      </div>
      {/* Une seule fenêtre à l'entrée : la fin d'essai prime sur les nouveautés,
          qui attendront la prochaine visite. */}
      {termine ? (
        <TrialEndedDialog reason={subscription.plan === "premium" ? "premium" : "trial"} />
      ) : (
        <NewsDialog orgCreatedAt={session.organization.createdAt} premium={plan === "premium"} />
      )}
    </div>
  );
}
