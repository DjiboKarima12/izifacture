import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Receipt } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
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
import { formatDate } from "@/lib/dates";
import { deriveDisplayStatus } from "@/lib/status";
import { pageCount, pageHref, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Devis" };

const PAGE_SIZE = 50;

export default async function QuotesPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await getSession();
  const search = searchParams.q?.trim() || undefined;

  const page = parsePage(searchParams.page);
  const params = { q: search };

  const { rows, total } = await repositories.invoices.list(session.orgId, {
    type: "quote",
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  if (rows.length === 0 && page > 1 && total > 0) {
    redirect(pageHref("/quotes", params, pageCount(total, PAGE_SIZE)));
  }

  return (
    <PageShell>
      <PageHeader
        title="Devis"
        description={
          search ? `${total} résultat${total > 1 ? "s" : ""} pour « ${search} »` : `${total} devis`
        }
        actions={
          <Button asChild>
            <Link href="/quotes/new">
              <Plus aria-hidden />
              Nouveau devis
            </Link>
          </Button>
        }
      />

      <Card className="mt-6">
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={search ? "Aucun devis ne correspond" : "Aucun devis"}
              description="Un devis propose un montant sans rien facturer. Une fois accepté, il se convertit en facture."
              action={
                search ? undefined : (
                  <Button asChild>
                    <Link href="/quotes/new">Créer un devis</Link>
                  </Button>
                )
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Numéro</TableHead>
                  <TableHead className="hidden sm:table-cell">Client</TableHead>
                  <TableHead className="hidden sm:table-cell">Émission</TableHead>
                  {/* Sur un devis, `dueDate` porte la fin de validité, pas une
                      échéance de paiement. */}
                  <TableHead className="hidden sm:table-cell">Valable jusqu&apos;au</TableHead>
                  <TableHead className="hidden sm:table-cell">Statut</TableHead>
                  <TableHead className="pr-6 text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((quote) => (
                  <TableRow key={quote.id} className="relative">
                    <TableCell className="tabular whitespace-nowrap pl-6 font-medium">
                      <Link
                        href={`/invoices/${quote.id}`}
                        className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {quote.number ?? <span className="text-muted-foreground">Brouillon</span>}
                      </Link>
                      <span className="mt-0.5 block whitespace-normal font-normal text-muted-foreground sm:hidden">
                        {quote.client?.name ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {quote.client?.name ?? "—"}
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {formatDate(quote.issueDate)}
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                      {formatDate(quote.dueDate)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <StatusBadge status={deriveDisplayStatus(quote)} type="quote" />
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap pr-6 text-right font-medium">
                      {formatAmount(quote.total, quote.currency)}
                      <span className="mt-1 block sm:hidden">
                        <StatusBadge status={deriveDisplayStatus(quote)} type="quote" />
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
            total={total}
            basePath="/quotes"
            params={params}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}
