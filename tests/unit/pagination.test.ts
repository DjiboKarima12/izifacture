import { describe, expect, it } from "vitest";

import { pageCount, pageHref, pageRangeLabel, parsePage } from "@/lib/pagination";

describe("parsePage", () => {
  it("lit un entier positif", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["2", "9"])).toBe(2);
  });

  it("retombe sur 1 pour toute saisie invalide", () => {
    for (const raw of [undefined, "", "0", "-2", "abc", "1.5", "9999999"]) {
      expect(parsePage(raw)).toBe(1);
    }
  });
});

describe("pageCount", () => {
  it("compte au moins une page, même vide", () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(50, 50)).toBe(1);
    expect(pageCount(51, 50)).toBe(2);
  });
});

describe("pageRangeLabel", () => {
  it("annonce les lignes visibles et le total", () => {
    expect(pageRangeLabel(1, 50, 132)).toBe("1–50 sur 132");
    expect(pageRangeLabel(3, 50, 132)).toBe("101–132 sur 132");
    expect(pageRangeLabel(1, 50, 0)).toBe("0 sur 0");
  });
});

describe("pageHref", () => {
  it("garde les filtres et omet la page 1", () => {
    expect(pageHref("/invoices", { status: "paid", q: undefined }, 1)).toBe(
      "/invoices?status=paid",
    );
    expect(pageHref("/invoices", { status: "paid" }, 2)).toBe("/invoices?status=paid&page=2");
  });

  it("n'hérite jamais d'une ancienne page", () => {
    expect(pageHref("/clients", { page: "7", q: "awa" }, 2)).toBe("/clients?q=awa&page=2");
  });
});
