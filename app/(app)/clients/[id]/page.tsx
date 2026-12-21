import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FileText, Mail, MapPin, Phone, Receipt } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClientDetailActions } from "@/components/clients/client-detail-actions";
import { getSession } from "@/lib/auth/session";
import { repositories } from "@/lib/data";
import { formatAmount } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { deriveDisplayStatus } from "@/lib/status";
import { amountDue } from "@/lib/tax";
import { pageCount, pageHref, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Client" };

const PAGE_SIZE = 25;

export default async function ClientDetailPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const params = await paramsPromise;
  const session = await getSession();
  const client = await repositories.clients.get(session.orgId, params.id);

  // 404 plutôt que 403 : on ne confirme pas l'existence d'un client
  // appartenant à une autre organisation.
  if (!client) notFound();

  const page = parsePage(searchParams.page);
  const basePath = `/clients/${client.id}`;

  const [{ rows: documents, total: documentCount }, totals] = await Promise.all([
    repositories.invoices.list(session.orgId, { clientId: client.id, page, pageSize: PAGE_SIZE }),
    // Calculés en base sur toutes ses factures émises — pas sur la page
    // affichée. Brouillons, devis et annulées ne sont pas du chiffre d'affaires.
    repositories.invoices.clientTotals(session.orgId, [client.id]),
  ]);

  if (documents.length === 0 && page > 1 && documentCount > 0) {
    redirect(pageHref(basePath, {}, pageCount(documentCount, PAGE_SIZE)));
  }

  const currency = session.organization.currency;
  const invoiced = totals[client.id]?.invoiced ?? 0;
  const paid = totals[client.id]?.paid ?? 0;

  return (
    <PageShell className="pt-0">
      <Link
        href="/clients"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Retour aux clients
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">{client.name}</h1>
            {client.archivedAt ? (
              <span className="rounded-md bg-status-cancelled-bg px-2 py-0.5 text-xs font-medium text-status-cancelled">
                Archivé
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {documentCount} document{documentCount > 1 ? "s" : ""} ·{" "}
            {formatAmount(invoiced, currency)} facturés
          </p>
        </div>

        <ClientDetailActions client={client} invoiceCount={documentCount} />
      </div>

      {/* `min-w-0` : sans lui, le tableau des documents élargit la grille et
          pousse les cartes hors de l'écran du téléphone. */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <h2 className="text-base font-semibold">Coordonnées</h2>
            </CardHeader>
            <CardContent className="space-y-2.5 pb-6 text-sm">
              {client.email ? (
                <p className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 break-words">{client.email}</span>
                </p>
              ) : null}
              {client.phone ? (
                <p className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>{client.phone}</span>
                </p>
              ) : null}
              {client.addressLine || client.city ? (
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    {client.addressLine}
                    {client.addressLine && (client.city || client.country) ? <br /> : null}
                    {[client.city, client.country].filter(Boolean).join(", ")}
                  </span>
                </p>
              ) : null}
              {client.taxId ? (
                <p className="flex items-start gap-2.5">
                  <Receipt className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>{client.taxId}</span>
                </p>
              ) : null}
              {!client.email && !client.phone && !client.addressLine && !client.taxId ? (
                <p className="text-muted-foreground">Aucune coordonnée renseignée.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <h2 className="text-base font-semibold">Encours</h2>
            </CardHeader>
            <CardContent className="space-y-2 pb-6 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Facturé</span>
                <span className="tabular font-medium">{formatAmount(invoiced, currency)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Encaissé</span>
                <span className="tabular font-medium">{formatAmount(paid, currency)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <span className="font-medium">Reste dû</span>
                <span className="tabular font-semibold">
                  {formatAmount(amountDue(invoiced, paid), currency)}
                </span>
              </div>
            </CardContent>
          </Card>

          {client.notes ? (
            <Card>
              <CardHeader className="pb-3">
                <h2 className="text-base font-semibold">Notes internes</h2>
              </CardHeader>
              <CardContent className="pb-6 text-sm text-muted-foreground">
                {client.notes}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-3 pb-4">
            <h2 className="text-base font-semibold">Documents</h2>
            <Button asChild size="sm">
              <Link href="/invoices/new">Nouvelle facture</Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {documents.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Aucun document"
                description="Les factures et devis adressés à ce client apparaîtront ici."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">Numéro</TableHead>
                    <TableHead className="hidden sm:table-cell">Émission</TableHead>
                    <TableHead className="hidden sm:table-cell">Statut</TableHead>
                    <TableHead className="pr-6 text-right">Montant</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((document) => (
                    <TableRow key={document.id} className="relative">
                      <TableCell className="tabular whitespace-nowrap pl-6 font-medium">
                        <Link
                          href={`/invoices/${document.id}`}
                          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {document.number ?? (
                            <span className="text-muted-foreground">Brouillon</span>
                          )}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                        {formatDate(document.issueDate)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <StatusBadge status={deriveDisplayStatus(document)} type={document.type} />
                      </TableCell>
                      <TableCell className="tabular whitespace-nowrap pr-6 text-right font-medium">
                        {formatAmount(document.total, document.currency)}
                        <span className="mt-1 block font-normal sm:hidden">
                          <StatusBadge
                            status={deriveDisplayStatus(document)}
                            type={document.type}
                          />
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={documentCount}
              basePath={basePath}
            />
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
