import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { pageCount, pageHref, pageRangeLabel } from "@/lib/pagination";

/**
 * Pied de liste : « 51–100 sur 132 », Précédent / Suivant.
 *
 * Rien ne s'affiche quand tout tient sur une page. Des liens et non des
 * boutons : la page est dans l'URL, donc partageable, et le retour arrière du
 * navigateur ramène à la bonne page.
 */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  params = {},
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  const pages = pageCount(total, pageSize);
  if (pages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 border-t border-border px-4 py-3"
    >
      <p className="tabular text-sm text-muted-foreground">
        {pageRangeLabel(page, pageSize, total)}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={pageHref(basePath, params, page - 1)} rel="prev">
              <ChevronLeft aria-hidden />
              Précédent
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft aria-hidden />
            Précédent
          </Button>
        )}
        {page < pages ? (
          <Button asChild variant="outline" size="sm">
            <Link href={pageHref(basePath, params, page + 1)} rel="next">
              Suivant
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Suivant
            <ChevronRight aria-hidden />
          </Button>
        )}
      </div>
    </nav>
  );
}
