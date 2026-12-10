/**
 * Parité des deux calculs de totaux : `lib/tax.ts` ↔ trigger
 * `compute_invoice_item_totals` — sur la VRAIE base.
 *
 *   npm run test:db
 *
 * Les totaux sont calculés deux fois, en TypeScript (aperçu, Server Actions)
 * et en PL/pgSQL (ce qui est enregistré). C'est une protection, et une dette :
 * si l'une des deux règles d'arrondi bouge seule, l'aperçu montrerait un
 * montant et la facture en enregistrerait un autre — sans qu'aucun test
 * unitaire ne le voie, puisqu'ils ne touchent pas la base.
 *
 * Ce test crée une boutique jetable, y écrit des brouillons couvrant les cas
 * qui piègent un arrondi (quantités à 3 décimales, taux à virgule, remises en
 * pourcentage et en montant, remise supérieure à la ligne), relit ce que la
 * base a calculé et le compare ligne à ligne. Tout est supprimé ensuite.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { computeLine, computeTotals, type ComputableLine } from "@/lib/tax";

function loadEnv(): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = { ...process.env };
  if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
      if (match && !env[match[1]!]) env[match[1]!] = match[2]!.trim();
    }
  }
  return env;
}

const env = loadEnv();
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY!;

async function call(
  path: string,
  options: { token?: string; key?: string; method?: string; body?: unknown; prefer?: string } = {},
) {
  const key = options.key ?? ANON;
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${options.token ?? key}`,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.prefer) headers.Prefer = options.prefer;
  const response = await fetch(`${URL_}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(`${path} : ${response.status} ${text}`);
  return data;
}

const admin = (path: string, options: Parameters<typeof call>[1] = {}) =>
  call(path, { ...options, key: SERVICE, token: SERVICE });

/* ------------------------------------------------------------ Cas testés */

type Case = ComputableLine & { label: string };

const CASES: Case[] = [
  { label: "simple", quantity: 1, unitPrice: 1000, taxRate: 18 },
  { label: "TVA à arrondir", quantity: 1, unitPrice: 7, taxRate: 18 },
  { label: "TVA à demi-franc", quantity: 1, unitPrice: 25, taxRate: 18 },
  { label: "taux à virgule", quantity: 3, unitPrice: 999, taxRate: 19.25 },
  { label: "taux 5,5", quantity: 7, unitPrice: 333, taxRate: 5.5 },
  { label: "sans TVA", quantity: 12, unitPrice: 18_500, taxRate: 0 },
  { label: "quantité millième", quantity: 0.001, unitPrice: 1_234_567, taxRate: 18 },
  { label: "quantité 2,333", quantity: 2.333, unitPrice: 1_501, taxRate: 18 },
  { label: "quantité 1,5", quantity: 1.5, unitPrice: 3, taxRate: 18 },
  { label: "quantité 999,999", quantity: 999.999, unitPrice: 9_999, taxRate: 18 },
  { label: "prix nul", quantity: 4, unitPrice: 0, taxRate: 18 },
  { label: "gros montant", quantity: 1, unitPrice: 9_999_999_999, taxRate: 18 },
  {
    label: "remise 10 %",
    quantity: 3,
    unitPrice: 6_500,
    taxRate: 18,
    discount: { type: "percent", value: 10 },
  },
  {
    label: "remise 33,33 %",
    quantity: 1,
    unitPrice: 1_001,
    taxRate: 18,
    discount: { type: "percent", value: 33.33 },
  },
  {
    label: "remise 0,5 %",
    quantity: 2.5,
    unitPrice: 777,
    taxRate: 19.25,
    discount: { type: "percent", value: 0.5 },
  },
  {
    label: "remise 100 %",
    quantity: 1,
    unitPrice: 5_000,
    taxRate: 18,
    discount: { type: "percent", value: 100 },
  },
  {
    label: "remise en montant",
    quantity: 2,
    unitPrice: 1_250,
    taxRate: 18,
    discount: { type: "amount", value: 333 },
  },
  {
    label: "remise supérieure à la ligne",
    quantity: 1,
    unitPrice: 500,
    taxRate: 18,
    discount: { type: "amount", value: 900 },
  },
  {
    label: "remise et quantité décimale",
    quantity: 0.75,
    unitPrice: 2_001,
    taxRate: 5.5,
    discount: { type: "amount", value: 1 },
  },
];

/* ------------------------------------------------------------ Décor */

let userId = "";
let orgId = "";
let token = "";

beforeAll(async () => {
  const email = `parite-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(18).toString("base64url");
  const user = await admin("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password, email_confirm: true, user_metadata: { full_name: "Test parité" } },
  });
  userId = user.id;
  token = (
    await call("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: { email, password },
    })
  ).access_token;
  await call("/rest/v1/rpc/create_organization", {
    token,
    method: "POST",
    body: { p_name: "Boutique parité" },
  });
  orgId = (await call(`/rest/v1/memberships?select=org_id&user_id=eq.${userId}`, { token }))[0]
    .org_id;
}, 60_000);

afterAll(async () => {
  // La boutique emporte ses documents en cascade (migration 20261210120000).
  if (orgId) await admin(`/rest/v1/organizations?id=eq.${orgId}`, { method: "DELETE" });
  if (userId) await admin(`/auth/v1/admin/users/${userId}`, { method: "DELETE" });
}, 60_000);

/* ------------------------------------------------------------ Test */

describe("parité lib/tax.ts ↔ compute_invoice_item_totals", () => {
  it("la base calcule chaque ligne et chaque total au franc près comme l'application", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const [invoice] = await call("/rest/v1/invoices", {
      token,
      method: "POST",
      prefer: "return=representation",
      body: {
        org_id: orgId,
        type: "invoice",
        issue_date: today,
        due_date: today,
        currency: "XOF",
      },
    });

    // Les montants calculés ne sont PAS envoyés : la base les écrit seule.
    await call("/rest/v1/invoice_items", {
      token,
      method: "POST",
      body: CASES.map((line, position) => ({
        invoice_id: invoice.id,
        position,
        description: line.label,
        quantity: line.quantity,
        unit_price: line.unitPrice,
        tax_rate: line.taxRate,
        discount_type: line.discount?.type ?? null,
        discount_value: line.discount?.value ?? null,
      })),
    });

    const items: Array<{
      position: number;
      line_subtotal: number;
      line_discount: number;
      line_tax: number;
      line_total: number;
    }> = await call(
      `/rest/v1/invoice_items?select=position,line_subtotal,line_discount,line_tax,line_total&invoice_id=eq.${invoice.id}&order=position`,
      { token },
    );

    const mismatches: string[] = [];
    for (const item of items) {
      const line = CASES[item.position]!;
      const expected = computeLine(line);
      const stored = {
        lineSubtotal: Number(item.line_subtotal),
        lineDiscount: Number(item.line_discount),
        lineTax: Number(item.line_tax),
        lineTotal: Number(item.line_total),
      };
      for (const field of ["lineSubtotal", "lineDiscount", "lineTax", "lineTotal"] as const) {
        if (stored[field] !== expected[field]) {
          mismatches.push(
            `${line.label} — ${field} : base ${stored[field]}, application ${expected[field]}`,
          );
        }
      }
    }
    expect(items).toHaveLength(CASES.length);
    expect(mismatches).toEqual([]);

    const [totals] = await call(
      `/rest/v1/invoices?select=subtotal,discount_total,tax_total,total&id=eq.${invoice.id}`,
      { token },
    );
    const expected = computeTotals(CASES);
    expect({
      subtotal: Number(totals.subtotal),
      discountTotal: Number(totals.discount_total),
      taxTotal: Number(totals.tax_total),
      total: Number(totals.total),
    }).toEqual({
      subtotal: expected.subtotal,
      discountTotal: expected.discountTotal,
      taxTotal: expected.taxTotal,
      total: expected.total,
    });
  }, 60_000);
});
