/**
 * Pagination des listes — logique pure.
 *
 * Une liste qui s'arrête aux N dernières lignes SANS le dire est pire qu'une
 * liste lente : l'en-tête annonce « 120 factures », le tableau en montre 50, et
 * rien n'indique où sont passées les autres. Chaque liste passe donc par ici.
 */

/** Lit `?page=` : tout ce qui n'est pas un entier ≥ 1 retombe sur la page 1. */
export function parsePage(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,6}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** « 51–100 sur 132 » */
export function pageRangeLabel(page: number, pageSize: number, total: number): string {
  if (total === 0) return "0 sur 0";
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return `${first}–${last} sur ${total}`;
}

/** URL d'une page en gardant les autres filtres ; la page 1 n'apparaît pas. */
export function pageHref(
  basePath: string,
  params: Record<string, string | undefined>,
  page: number,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key !== "page" && value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const qs = query.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
