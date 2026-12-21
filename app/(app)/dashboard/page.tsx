import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowUpRight, CreditCard, FileText, Wallet } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { MonthlyChart } from "@/components/dashboard/monthly-chart";
import { FirstSteps, type FirstStep } from "@/components/dashboard/first-steps";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getSession } from "@/lib/auth/session";
import { repositories } from "@/lib/data";
import { formatAmount } from "@/lib/money";
import { formatDate, todayIso } from "@/lib/dates";
import { deriveDisplayStatus } from "@/lib/status";
import type { IsoDate } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Dashboard" };

/** Variation en pourcentage, formatée avec son signe. `null` si non calculable. */
function formatDelta(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change * 10) / 10;
  return `${rounded >= 0 ? "+" : ""}${rounded.toLocaleString("fr-FR")} %`;
}

export default async function DashboardPage() {
  const session = await getSession();
  const today = todayIso();
  const currentMonth = today.slice(0, 7);

  // Des COMPTES demandés à la base (pageSize 1, on ne garde que `total`), et
  // non des listes de 500 filtrées ici : au-delà de 500 factures, ces chiffres
  // devenaient faux sans le dire.
  const [stats, monthly, recentPage, outstanding, newClientsPage, productsPage] = await Promise.all(
    [
      repositories.invoices.stats(session.orgId),
      repositories.invoices.monthlyTotals(session.orgId, 12),
      repositories.invoices.list(session.orgId, { type: "invoice", pageSize: 5 }),
      repositories.invoices.list(session.orgId, {
        type: "invoice",
        status: "outstanding",
        pageSize: 1,
      }),
      repositories.clients.list(session.orgId, {
        createdFrom: `${currentMonth}-01` as IsoDate,
        pageSize: 1,
      }),
      repositories.products.list(session.orgId, { pageSize: 1 }),
    ],
  );

  const recent = recentPage.rows;
  const outstandingCount = outstanding.total;

  const thisMonth = monthly.at(-1);
  const lastMonth = monthly.at(-2);
  const paidDelta = thisMonth && lastMonth ? formatDelta(thisMonth.paid, lastMonth.paid) : null;

  const newClients = newClientsPage.total;

  const firstName = session.user.name.split(" ")[0];

  /**
   * Les CHIFFRES DE L'ENTREPRISE ne sont pas montrés à un caissier.
   *
   * Encaissé du mois, créances, retards : c'est la santé du commerce, et
   * beaucoup de commerçants ne souhaitent pas que leur personnel la connaisse.
   * Les factures récentes restent visibles — il en a besoin pour travailler.
   *
   * Ce masquage n'est PAS une protection : la RLS laisse un membre lire les
   * factures, donc quelqu'un de déterminé recalculerait le total. C'est une
   * question de discrétion, pas de sécurité, et il vaut mieux le dire.
   */
  const voitLesChiffres = session.role === "owner" || session.role === "admin";

  // Les premiers pas concernent qui MONTE la boutique, pas le caissier qu'on y a invité.
  const org = session.organization;
  const premiersPas: FirstStep[] = [
    {
      done: Boolean(org.phone && (org.addressLine || org.city)),
      title: "Complétez votre boutique",
      description: "Téléphone et adresse s'impriment sur chaque ticket remis au client.",
      href: "/settings",
      action: "Compléter",
    },
    {
      done: productsPage.total > 0,
      title: "Ajoutez votre premier article",
      description: "Nom, prix et code-barres : le scan à la douchette le retrouvera tout seul.",
      href: "/products",
      action: "Ajouter",
    },
    {
      done: stats.invoiceCount > 0,
      title: "Faites votre première vente",
      description: "Scannez, encaissez, le ticket part sur WhatsApp en un clic.",
      href: "/invoices/new",
      action: "Vendre",
    },
  ];
  const afficherPremiersPas = voitLesChiffres && premiersPas.some((s) => !s.done);

  return (
    <PageShell className="max-w-[1240px] pt-0">
      <h1 className="text-xl font-bold tracking-tight">Bonjour, {firstName}</h1>

      {/* En tête : sur téléphone, sous quatre tuiles à zéro, personne ne la trouverait. */}
      {afficherPremiersPas ? <FirstSteps steps={premiersPas} /> : null}

      {voitLesChiffres ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            order={0}
            accent="paid"
            label="Total Encaissé"
            value={formatAmount(stats.totalPaid, session.organization.currency)}
            context={
              paidDelta ? `${paidDelta} par rapport au mois dernier` : "Premier mois de référence"
            }
            icon={Wallet}
          />
          <StatCard
            order={1}
            accent="pending"
            label="Factures en Attente"
            value={formatAmount(stats.totalOutstanding, session.organization.currency)}
            context={`${outstandingCount} facture${outstandingCount > 1 ? "s" : ""} envoyée${outstandingCount > 1 ? "s" : ""}`}
            icon={FileText}
          />
          <StatCard
            order={2}
            accent="overdue"
            label="En Retard"
            value={formatAmount(stats.totalOverdue, session.organization.currency)}
            context={`${stats.overdueCount} facture${stats.overdueCount > 1 ? "s" : ""} en retard`}
            icon={Activity}
            tone="critical"
          />
          <StatCard
            order={3}
            accent="info"
            label="Nouveaux Clients"
            value={`+${newClients}`}
            context="Ce mois-ci"
            icon={CreditCard}
          />
        </div>
      ) : null}

      {/* Entre après les quatre tuiles : la rangée se pose, puis le tableau. */}
      <Card className="animate-rise-in mt-5" style={{ animationDelay: "260ms" }}>
        <CardHeader className="flex-row items-start justify-between gap-4 pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Factures Récentes</h2>
            <p className="text-sm text-muted-foreground">
              Aperçu de vos 5 dernières factures générées.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/invoices">
              Tout voir
              <ArrowUpRight aria-hidden />
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="px-0 pb-0">
          {recent.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucune facture pour l'instant"
              description="Créez votre première facture, elle apparaîtra ici avec son statut de paiement."
              action={
                // Les premiers pas portent déjà « Faites votre première vente » : pas de doublon.
                afficherPremiersPas ? undefined : (
                  <Button asChild>
                    <Link href="/invoices/new">Créer une facture</Link>
                  </Button>
                )
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Client</TableHead>
                  <TableHead className="hidden sm:table-cell">Numéro</TableHead>
                  <TableHead className="hidden sm:table-cell">Date</TableHead>
                  <TableHead className="hidden sm:table-cell">Statut</TableHead>
                  <TableHead className="pr-6 text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="pl-6">
                      {invoice.client ? (
                        <>
                          <span className="block font-medium">{invoice.client.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {invoice.client.email ?? "—"}
                          </span>
                        </>
                      ) : (
                        /* Vente au comptoir : pas de client, ce qui n'est pas une donnée manquante. */
                        <span className="block text-muted-foreground">Client de passage</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {invoice.number ?? "—"}
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {formatDate(invoice.issueDate)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <StatusBadge status={deriveDisplayStatus(invoice, today)} />
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap pr-6 text-right font-semibold">
                      {formatAmount(invoice.total, invoice.currency)}
                      <span className="mt-1 block font-normal sm:hidden">
                        <StatusBadge status={deriveDisplayStatus(invoice, today)} />
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Le graphique ferme la séquence : on le lit après les chiffres. Il porte
          les mêmes totaux, donc il suit la même règle. */}
      {voitLesChiffres ? (
        <Card className="animate-rise-in mt-5" style={{ animationDelay: "320ms" }}>
          <CardHeader className="pb-4">
            <h2 className="text-base font-semibold">Facturé et encaissé</h2>
            <p className="text-sm text-muted-foreground">Sur les 12 derniers mois.</p>
          </CardHeader>
          <CardContent>
            <MonthlyChart data={monthly} />
          </CardContent>
        </Card>
      ) : null}
    </PageShell>
  );
}
