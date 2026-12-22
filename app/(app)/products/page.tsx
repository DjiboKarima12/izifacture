import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Barcode, Package, Pencil, Plus } from "lucide-react";

import { ProductFormDialog } from "@/components/products/product-form-dialog";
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

export const metadata: Metadata = { title: "Produits" };

const PAGE_SIZE = 100;

/**
 * Catalogue des articles vendus.
 *
 * Enregistrer un produit une fois évite de retaper son nom, son prix et son
 * taux à chaque vente — à cinquante ventes par jour, c'est la principale perte
 * de temps et la principale source de fautes de frappe sur un prix.
 */
export default async function ProductsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await getSession();
  const search = searchParams.q?.trim() || undefined;
  const page = parsePage(searchParams.page);
  const params = { q: search };

  const { rows: products, total } = await repositories.products.list(session.orgId, {
    search,
    page,
    pageSize: PAGE_SIZE,
  });

  if (products.length === 0 && page > 1 && total > 0) {
    redirect(pageHref("/products", params, pageCount(total, PAGE_SIZE)));
  }

  const { currency, defaultTaxRate } = session.organization;

  /**
   * Un caissier lit le catalogue, il ne le modifie pas — la RLS le refuse
   * depuis `20260915150000`. On masque donc les commandes plutôt que de les
   * afficher pour les voir échouer au clic.
   */
  const peutModifier = session.role === "owner" || session.role === "admin";
  // Compté sur la page affichée : n'est montré que si tout le catalogue y tient.
  const avecCode =
    total <= PAGE_SIZE ? products.filter((product) => product.barcode !== null).length : 0;

  return (
    <PageShell>
      <PageHeader
        title="Produits"
        description={
          search
            ? `${total} résultat${total > 1 ? "s" : ""} pour « ${search} »`
            : `${total} produit${total > 1 ? "s" : ""}${avecCode > 0 ? ` · ${avecCode} avec code-barres` : ""}`
        }
        actions={
          peutModifier ? (
            <ProductFormDialog
              currency={currency}
              defaultTaxRate={defaultTaxRate}
              trigger={
                <Button>
                  <Plus aria-hidden />
                  Nouveau produit
                </Button>
              }
            />
          ) : undefined
        }
      />

      <Card className="mt-6">
        <CardContent className="p-0">
          {products.length === 0 ? (
            <EmptyState
              icon={Package}
              title={search ? "Aucun produit ne correspond" : "Aucun produit"}
              description={
                search
                  ? "Essayez un autre nom ou un autre code-barres."
                  : "Enregistrez vos articles une fois : vous n'aurez plus à retaper leur nom ni leur prix sur chaque facture."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produit</TableHead>
                  <TableHead className="hidden sm:table-cell">Code-barres</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">TVA</TableHead>
                  <TableHead className="text-right">Prix unitaire</TableHead>
                  <TableHead className="w-px">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium">
                      {product.name}
                      {product.unit ? (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          / {product.unit}
                        </span>
                      ) : null}
                    </TableCell>

                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {product.barcode ? (
                        <span className="tabular inline-flex items-center gap-1.5 text-xs">
                          <Barcode className="size-3.5" aria-hidden />
                          {product.barcode}
                        </span>
                      ) : (
                        <span className="text-xs">—</span>
                      )}
                    </TableCell>

                    <TableCell className="tabular hidden text-right text-muted-foreground sm:table-cell">
                      {product.taxRate} %
                    </TableCell>

                    <TableCell className="tabular whitespace-nowrap text-right font-medium">
                      {formatAmount(product.unitPrice, currency)}
                    </TableCell>

                    <TableCell className="pr-4 text-right">
                      {peutModifier ? (
                        <ProductFormDialog
                          product={product}
                          currency={currency}
                          defaultTaxRate={defaultTaxRate}
                          trigger={
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`Modifier ${product.name}`}
                            >
                              <Pencil aria-hidden />
                              <span className="hidden sm:inline">Modifier</span>
                            </Button>
                          }
                        />
                      ) : null}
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
            basePath="/products"
            params={params}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}
