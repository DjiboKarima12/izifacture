import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, Plus, Search } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { ExportMonth } from "@/components/invoices/export-month";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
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
import { repositories, type InvoiceListFilters } from "@/lib/data";
import { formatAmount } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { deriveDisplayStatus, STATUS_LABELS } from "@/lib/status";
import { amountDue } from "@/lib/tax";
import { pageCount, pageHref, parsePage } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Factures" };

const PAGE_SIZE = 50;

const FILTERS = [
  { value: "", label: "Toutes" },
  { value: "draft", label: STATUS_LABELS.draft },
  { value: "sent", label: STATUS_LABELS.sent },
  { value: "partially_paid", label: STATUS_LABELS.partially_paid },
  { value: "overdue", label: STATUS_LABELS.overdue },
  { value: "paid", label: STATUS_LABELS.paid },
] as const;

export default async function InvoicesPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; vue?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await getSession();

  const status = FILTERS.some((filter) => filter.value === searchParams.status)
    ? (searchParams.status as InvoiceListFilters["status"])
    : undefined;

  // Les avoirs ont leur onglet ici plutôt qu'une page à part : ce sont des
  // corrections de factures, on les cherche au même endroit.
  const avoirs = searchParams.vue === "avoirs";
  const page = parsePage(searchParams.page);
  const params = avoirs
    ? { vue: "avoirs", q: searchParams.q }
    : { status: status || undefined, q: searchParams.q };

  const { rows, total } = await repositories.invoices.list(session.orgId, {
    type: avoirs ? "credit_note" : "invoice",
    status: avoirs ? undefined : status || undefined,
    search: searchParams.q,
    page,
    pageSize: PAGE_SIZE,
  });

  // Lien périmé (« page 9 » d'une liste qui n'en a plus que 3) : dernière page.
  if (rows.length === 0 && page > 1 && total > 0) {
    redirect(pageHref("/invoices", params, pageCount(total, PAGE_SIZE)));
  }

  return (
    <PageShell>
      <PageHeader
        title="Factures"
        description={
          avoirs
            ? `${total} avoir${total > 1 ? "s" : ""}`
            : `${total} facture${total > 1 ? "s" : ""}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportMonth kind="factures" />
            <Button asChild>
              <Link href="/invoices/new">
                <Plus aria-hidden />
                Nouvelle facture
              </Link>
            </Button>
          </div>
        }
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Filtres en une seule rangée au-dessus du tableau. */}
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((filter) => {
            const active = !avoirs && (searchParams.status ?? "") === filter.value;
            const query = new URLSearchParams();
            if (filter.value) query.set("status", filter.value);
            if (searchParams.q) query.set("q", searchParams.q);

            return (
              <Link
                key={filter.value || "all"}
                href={`/invoices${query.toString() ? `?${query}` : ""}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                {filter.label}
              </Link>
            );
          })}
          <Link
            href={`/invoices?vue=avoirs${searchParams.q ? `&q=${encodeURIComponent(searchParams.q)}` : ""}`}
            aria-current={avoirs ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              avoirs
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            Avoirs
          </Link>
        </div>

        <form className="relative sm:w-64" action="/invoices">
          {avoirs ? <input type="hidden" name="vue" value="avoirs" /> : null}
          {!avoirs && searchParams.status ? (
            <input type="hidden" name="status" value={searchParams.status} />
          ) : null}
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            name="q"
            defaultValue={searchParams.q ?? ""}
            placeholder="Numéro ou client…"
            aria-label="Rechercher une facture"
            className="pl-9"
          />
        </form>
      </div>

      <Card className="mt-4">
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={avoirs ? "Aucun avoir" : "Aucune facture ne correspond"}
              description={
                avoirs
                  ? "Un avoir corrige une facture déjà émise. Il se crée depuis la facture concernée."
                  : "Ajustez les filtres, ou créez une nouvelle facture."
              }
              action={
                avoirs ? undefined : (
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
                  {/* Sur téléphone, deux colonnes seulement : le numéro avec le client
                      dessous, le total avec le statut dessous. Trois colonnes ne
                      tiennent pas en 360 px sans couper le montant. */}
                  <TableHead>Numéro</TableHead>
                  <TableHead className="hidden sm:table-cell">Client</TableHead>
                  <TableHead className="hidden sm:table-cell">Émission</TableHead>
                  <TableHead className="hidden sm:table-cell">Échéance</TableHead>
                  <TableHead className="hidden sm:table-cell">Statut</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Reste dû</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((invoice) => (
                  <TableRow key={invoice.id} className="relative">
                    <TableCell className="tabular whitespace-nowrap font-medium">
                      {/* Le lien couvre toute la ligne, mais reste un vrai lien :
                          navigable au clavier et ouvrable dans un nouvel onglet. */}
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {invoice.number ?? <span className="text-muted-foreground">Brouillon</span>}
                      </Link>
                      <span className="mt-0.5 block whitespace-normal font-normal text-muted-foreground sm:hidden">
                        {invoice.client?.name ?? "Client de passage"}
                      </span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {invoice.client?.name ?? (
                        <span className="text-muted-foreground">Client de passage</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {formatDate(invoice.issueDate)}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {formatDate(invoice.dueDate)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <StatusBadge status={deriveDisplayStatus(invoice)} type={invoice.type} />
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right font-medium">
                      {formatAmount(invoice.total, invoice.currency)}
                      <span className="mt-1 block sm:hidden">
                        <StatusBadge status={deriveDisplayStatus(invoice)} type={invoice.type} />
                      </span>
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-right text-muted-foreground sm:table-cell">
                      {avoirs
                        ? "—"
                        : formatAmount(
                            amountDue(invoice.total, invoice.amountPaid),
                            invoice.currency,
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
            basePath="/invoices"
            params={params}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}
