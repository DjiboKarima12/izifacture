import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail, Phone, Plus, Users } from "lucide-react";

import { ClientFormDialog } from "@/components/clients/client-form-dialog";

import { PageShell } from "@/components/layout/page-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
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
import { pageCount, pageHref, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Clients" };

const PAGE_SIZE = 50;

export default async function ClientsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await getSession();
  const search = searchParams.q?.trim() || undefined;

  const page = parsePage(searchParams.page);
  const params = { q: search };

  const { rows: clients, total } = await repositories.clients.list(session.orgId, {
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  if (clients.length === 0 && page > 1 && total > 0) {
    redirect(pageHref("/clients", params, pageCount(total, PAGE_SIZE)));
  }

  // Chiffre d'affaires de chaque client affiché, calculé sur TOUTES ses
  // factures émises (brouillons et annulées exclus) — et non sur les 500
  // dernières factures de la boutique, ce qui sous-estimait les anciens clients.
  const totals = await repositories.invoices.clientTotals(
    session.orgId,
    clients.map((client) => client.id),
  );

  return (
    <PageShell>
      <PageHeader
        title="Clients"
        description={
          search
            ? `${total} résultat${total > 1 ? "s" : ""} pour « ${search} »`
            : `${total} client${total > 1 ? "s" : ""}`
        }
        actions={
          <ClientFormDialog
            trigger={
              <Button>
                <Plus aria-hidden />
                Nouveau client
              </Button>
            }
          />
        }
      />

      <Card className="mt-6">
        <CardContent className="p-0">
          {clients.length === 0 ? (
            <EmptyState
              icon={Users}
              title={search ? "Aucun client ne correspond" : "Aucun client"}
              description={
                search
                  ? "Essayez un autre nom ou une autre adresse email."
                  : "Ajoutez un client pour pouvoir lui adresser des factures."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Nom</TableHead>
                  <TableHead className="hidden sm:table-cell">Contact</TableHead>
                  <TableHead className="hidden sm:table-cell">Ville</TableHead>
                  <TableHead className="text-right">Facturé</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clients.map((client) => (
                  <TableRow key={client.id} className="relative">
                    <TableCell className="font-medium">
                      {/* Le lien couvre la ligne tout en restant un vrai lien :
                          navigable au clavier, ouvrable dans un nouvel onglet. */}
                      <Link
                        href={`/clients/${client.id}`}
                        className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {client.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="space-y-0.5 text-xs text-muted-foreground">
                        {client.email ? (
                          <p className="flex items-center gap-1.5">
                            <Mail className="size-3" aria-hidden />
                            {client.email}
                          </p>
                        ) : null}
                        {client.phone ? (
                          <p className="flex items-center gap-1.5">
                            <Phone className="size-3" aria-hidden />
                            {client.phone}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {[client.city, client.country].filter(Boolean).join(", ") || "—"}
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right font-medium">
                      {formatAmount(
                        totals[client.id]?.invoiced ?? 0,
                        session.organization.currency,
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            basePath="/clients"
            params={params}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}
