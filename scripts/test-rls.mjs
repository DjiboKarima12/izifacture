#!/usr/bin/env node
/**
 * Test d'isolation entre boutiques (RLS) — sur la VRAIE base.
 *
 *   npm run test:rls
 *
 * Le test le plus important du projet : il prouve qu'un utilisateur de la
 * boutique B ne peut ni LIRE ni MODIFIER quoi que ce soit de la boutique A.
 * Les tests unitaires tournent sur le mock, qui n'a pas de RLS : seule une
 * vraie base, avec de vrais jetons d'utilisateurs, peut le démontrer.
 *
 * Déroulé :
 *  1. crée deux comptes jetables (adresse confirmée d'office : aucun email
 *     n'est envoyé) et leur boutique, par le même RPC que l'inscription ;
 *  2. A remplit sa boutique : client, produit, facture émise, encaissement ;
 *  3. B tente de lire chaque table de A, de modifier, d'insérer chez A,
 *     d'appeler les RPC sur les documents de A — tout doit échouer ;
 *  4. supprime TOUT ce qui a été créé, même si le test échoue en route.
 *
 * Lit `.env.local` (ou l'environnement) : NEXT_PUBLIC_SUPABASE_URL,
 * NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

function loadEnv() {
  const env = { ...process.env };
  if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
      if (match && !env[match[1]]) env[match[1]] = match[2].trim();
    }
  }
  return env;
}

const env = loadEnv();
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !ANON || !SERVICE) {
  console.error("Variables Supabase manquantes (URL, clé anon, clé service).");
  process.exit(2);
}

/* ------------------------------------------------------------- Requêtes */

async function call(path, { token, key = ANON, method = "GET", body, prefer } = {}) {
  const headers = { apikey: key, Authorization: `Bearer ${token ?? key}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(`${URL_}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, ok: response.ok, data };
}

const admin = (path, options = {}) => call(path, { ...options, key: SERVICE, token: SERVICE });

function must(result, what) {
  if (!result.ok) throw new Error(`${what} : ${result.status} ${JSON.stringify(result.data)}`);
  return result.data;
}

/* ------------------------------------------------------------- Résultats */

const results = [];
function check(ok, label, detail = "") {
  results.push({ ok, label });
  console.log(`${ok ? "  ✓" : "  ✗"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
}

/* ------------------------------------------------------------- Comptes */

async function createUser(tag) {
  const email = `rls-${tag}-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(18).toString("base64url");
  const user = must(
    await admin("/auth/v1/admin/users", {
      method: "POST",
      body: {
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: `Test RLS ${tag}` },
      },
    }),
    `création du compte ${tag}`,
  );
  const session = must(
    await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } }),
    `connexion ${tag}`,
  );
  return { id: user.id, token: session.access_token };
}

async function createOrg(user, name) {
  must(
    await call("/rest/v1/rpc/create_organization", {
      token: user.token,
      method: "POST",
      body: { p_name: name },
    }),
    `boutique ${name}`,
  );
  const rows = must(
    await call(`/rest/v1/memberships?select=org_id&user_id=eq.${user.id}`, { token: user.token }),
    "lecture de l'appartenance",
  );
  return rows[0].org_id;
}

/* ------------------------------------------------------------- Scénario */

const created = { users: [], orgs: [] };

async function main() {
  console.log("Préparation : deux boutiques jetables…");
  const a = await createUser("a");
  created.users.push(a.id);
  const b = await createUser("b");
  created.users.push(b.id);
  const orgA = await createOrg(a, "Boutique RLS A");
  created.orgs.push(orgA);
  const orgB = await createOrg(b, "Boutique RLS B");
  created.orgs.push(orgB);

  // A remplit sa boutique par ses propres droits, comme dans l'application.
  const asA = (path, options = {}) => call(path, { ...options, token: a.token });
  const [client] = must(
    await asA("/rest/v1/clients", {
      method: "POST",
      prefer: "return=representation",
      body: { org_id: orgA, name: "Client secret de A", phone: "90000000" },
    }),
    "client de A",
  );
  const [product] = must(
    await asA("/rest/v1/products", {
      method: "POST",
      prefer: "return=representation",
      body: { org_id: orgA, name: "Produit de A", unit_price: 1000, tax_rate: 0 },
    }),
    "produit de A",
  );
  const today = new Date().toISOString().slice(0, 10);
  const [invoice] = must(
    await asA("/rest/v1/invoices", {
      method: "POST",
      prefer: "return=representation",
      body: {
        org_id: orgA,
        client_id: client.id,
        type: "invoice",
        issue_date: today,
        due_date: today,
        currency: "XOF",
      },
    }),
    "facture de A",
  );
  must(
    await asA("/rest/v1/invoice_items", {
      method: "POST",
      body: {
        invoice_id: invoice.id,
        position: 0,
        description: "Article",
        quantity: 2,
        unit_price: 5000,
        tax_rate: 0,
      },
    }),
    "ligne de A",
  );
  must(
    await asA("/rest/v1/rpc/issue_invoice", { method: "POST", body: { p_invoice: invoice.id } }),
    "émission de la facture de A",
  );
  must(
    await asA("/rest/v1/payments", {
      method: "POST",
      body: { org_id: orgA, invoice_id: invoice.id, amount: 4000, method: "cash" },
    }),
    "encaissement de A",
  );

  // Contrôle du décor : A voit bien ses propres données (sinon le test
  // « B ne voit rien » ne prouverait rien).
  const ownView = await asA(`/rest/v1/invoices?select=id&id=eq.${invoice.id}`);
  check(ownView.ok && ownView.data.length === 1, "A voit sa propre facture (contrôle du test)");

  const asB = (path, options = {}) => call(path, { ...options, token: b.token });

  console.log("\nB tente de LIRE les données de A :");
  const reads = {
    organizations: `id=eq.${orgA}`,
    memberships: `org_id=eq.${orgA}`,
    subscriptions: `org_id=eq.${orgA}`,
    clients: `org_id=eq.${orgA}`,
    products: `org_id=eq.${orgA}`,
    invoices: `org_id=eq.${orgA}`,
    invoice_items: `invoice_id=eq.${invoice.id}`,
    invoice_events: `org_id=eq.${orgA}`,
    invoice_counters: `org_id=eq.${orgA}`,
    payments: `org_id=eq.${orgA}`,
    invitations: `org_id=eq.${orgA}`,
    recurring_schedules: `org_id=eq.${orgA}`,
    billing_events: `org_id=eq.${orgA}`,
    invoices_view: `org_id=eq.${orgA}`,
    payments_view: `org_id=eq.${orgA}`,
  };
  for (const [table, filter] of Object.entries(reads)) {
    const result = await asB(`/rest/v1/${table}?select=*&${filter}`);
    // Refus (401/403/404) ou liste vide : les deux protègent. Une ligne lue = fuite.
    const leaked = result.ok && Array.isArray(result.data) && result.data.length > 0;
    check(
      !leaked,
      `${table} : rien de visible`,
      leaked ? `${result.data.length} ligne(s) lue(s)` : "",
    );
  }

  const stats = await asB("/rest/v1/rpc/dashboard_stats", {
    method: "POST",
    body: { p_org: orgA },
  });
  const statsLeak =
    stats.ok &&
    stats.data &&
    Number(stats.data.invoiceCount ?? 0) + Number(stats.data.totalInvoiced ?? 0) > 0;
  check(!statsLeak, "dashboard_stats de A : rien de visible", JSON.stringify(stats.data));

  const monthly = await asB("/rest/v1/rpc/monthly_totals", {
    method: "POST",
    body: { p_org: orgA, p_months: 12 },
  });
  const monthlyLeak =
    monthly.ok &&
    Array.isArray(monthly.data) &&
    monthly.data.some((row) => Number(row.invoiced) + Number(row.paid) > 0);
  check(!monthlyLeak, "monthly_totals de A : rien de visible");

  console.log("\nB tente de MODIFIER les données de A :");
  const patchClient = await asB(`/rest/v1/clients?id=eq.${client.id}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { name: "Piraté" },
  });
  const deleteProduct = await asB(`/rest/v1/products?id=eq.${product.id}`, {
    method: "DELETE",
    prefer: "return=representation",
  });
  const deletePayment = await asB(`/rest/v1/payments?org_id=eq.${orgA}`, {
    method: "DELETE",
    prefer: "return=representation",
  });
  const patchOrg = await asB(`/rest/v1/organizations?id=eq.${orgA}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { name: "Piraté" },
  });
  const touched = (result) => result.ok && Array.isArray(result.data) && result.data.length > 0;
  check(!touched(patchClient), "modifier un client de A : refusé");
  check(!touched(deleteProduct), "supprimer un produit de A : refusé");
  check(!touched(deletePayment), "supprimer un encaissement de A : refusé");
  check(!touched(patchOrg), "renommer la boutique de A : refusé");

  console.log("\nB tente d'ÉCRIRE dans la boutique de A :");
  const insertClient = await asB("/rest/v1/clients", {
    method: "POST",
    body: { org_id: orgA, name: "Intrus" },
  });
  check(!insertClient.ok, "créer un client chez A : refusé");
  const insertInvoice = await asB("/rest/v1/invoices", {
    method: "POST",
    body: { org_id: orgA, type: "invoice", issue_date: today, due_date: today, currency: "XOF" },
  });
  check(!insertInvoice.ok, "créer une facture chez A : refusé");
  const insertPayment = await asB("/rest/v1/payments", {
    method: "POST",
    body: { org_id: orgB, invoice_id: invoice.id, amount: 100, method: "cash" },
  });
  check(!insertPayment.ok, "encaisser sur une facture de A depuis B : refusé");
  const insertMember = await asB("/rest/v1/memberships", {
    method: "POST",
    body: { org_id: orgA, user_id: b.id, role: "owner" },
  });
  check(!insertMember.ok, "s'ajouter membre de la boutique A : refusé");
  const insertSub = await asB("/rest/v1/subscriptions", {
    method: "POST",
    body: { org_id: orgB, plan: "premium", status: "active" },
  });
  const patchSub = await asB(`/rest/v1/subscriptions?org_id=eq.${orgB}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { plan: "premium" },
  });
  check(!insertSub.ok && !touched(patchSub), "s'offrir le Premium sans payer : refusé");

  console.log("\nB tente d'appeler les fonctions sur les documents de A :");
  for (const [fn, body] of [
    ["create_credit_note", { p_invoice: invoice.id }],
    ["issue_invoice", { p_invoice: invoice.id }],
    ["convert_quote_to_invoice", { p_quote: invoice.id }],
  ]) {
    const result = await asB(`/rest/v1/rpc/${fn}`, { method: "POST", body });
    check(!result.ok, `${fn} : refusé`);
  }

  console.log("\nB, essai terminé, tente d'émettre en appelant la base directement :");
  const [draftB] = must(
    await asB("/rest/v1/invoices", {
      method: "POST",
      prefer: "return=representation",
      body: { org_id: orgB, type: "invoice", issue_date: today, due_date: today, currency: "XOF" },
    }),
    "brouillon de B",
  );
  must(
    await asB("/rest/v1/invoice_items", {
      method: "POST",
      body: { invoice_id: draftB.id, position: 0, description: "A", quantity: 1, unit_price: 100, tax_rate: 0 },
    }),
    "ligne de B",
  );
  const longAgo = new Date(Date.now() - 40 * 86_400_000).toISOString();
  must(
    await admin(`/rest/v1/organizations?id=eq.${orgB}`, { method: "PATCH", body: { created_at: longAgo } }),
    "vieillir la boutique B",
  );
  const lateIssue = await asB("/rest/v1/rpc/issue_invoice", {
    method: "POST",
    body: { p_invoice: draftB.id },
  });
  check(!lateIssue.ok, "émettre après la fin de l'essai : refusé");
  must(
    await admin(`/rest/v1/subscriptions?org_id=eq.${orgB}`, {
      method: "PATCH",
      body: { plan: "premium", status: "active", current_period_end: null },
    }),
    "passer B en premium",
  );
  const premiumIssue = await asB("/rest/v1/rpc/issue_invoice", {
    method: "POST",
    body: { p_invoice: draftB.id },
  });
  check(premiumIssue.ok, "émettre en premium (contrôle du test)", JSON.stringify(premiumIssue.data));

  // Rien n'a bougé chez A, vu par l'administrateur.
  const [after] = must(await admin(`/rest/v1/clients?select=name&id=eq.${client.id}`), "relecture");
  const paymentsLeft = must(
    await admin(`/rest/v1/payments?select=id&org_id=eq.${orgA}`),
    "relecture",
  );
  check(
    after.name === "Client secret de A" && paymentsLeft.length === 1,
    "les données de A sont intactes",
  );

  /*
   * DANS la boutique : la RLS sépare les boutiques, mais un membre légitime
   * peut aussi écrire directement dans la base avec sa propre session, sans
   * passer par les écrans. Ce qui suit vérifie que les rôles et les montants
   * ne se trafiquent pas de l'intérieur.
   */
  console.log("\nUn administrateur et un caissier de A tentent de tricher :");
  const adminA = await createUser("admin");
  created.users.push(adminA.id);
  const caissier = await createUser("caissier");
  created.users.push(caissier.id);
  must(
    await asA("/rest/v1/memberships", {
      method: "POST",
      body: [
        { org_id: orgA, user_id: adminA.id, role: "admin" },
        { org_id: orgA, user_id: caissier.id, role: "member" },
      ],
    }),
    "ajout de l'administrateur et du caissier",
  );
  const asAdmin = (path, options = {}) => call(path, { ...options, token: adminA.token });
  const asCaissier = (path, options = {}) => call(path, { ...options, token: caissier.token });

  const promote = await asAdmin(
    `/rest/v1/memberships?org_id=eq.${orgA}&user_id=eq.${adminA.id}`,
    { method: "PATCH", prefer: "return=representation", body: { role: "owner" } },
  );
  check(!touched(promote), "l'administrateur se nomme propriétaire : refusé");
  const evict = await asAdmin(`/rest/v1/memberships?org_id=eq.${orgA}&user_id=eq.${a.id}`, {
    method: "DELETE",
    prefer: "return=representation",
  });
  check(!touched(evict), "l'administrateur retire le propriétaire : refusé");
  const ownerInvite = await asAdmin("/rest/v1/invitations", {
    method: "POST",
    body: { org_id: orgA, code: "PRPRTA23", role: "owner" },
  });
  check(!ownerInvite.ok, "l'administrateur crée une invitation « propriétaire » : refusé");
  const memberInvite = await asAdmin("/rest/v1/invitations", {
    method: "POST",
    body: { org_id: orgA, code: "MBRXYZ34", role: "member" },
  });
  check(memberInvite.ok, "l'administrateur invite un caissier (contrôle du test)");

  const fakePaid = await asCaissier(`/rest/v1/invoices?id=eq.${invoice.id}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { status: "paid", amount_paid: 10000, paid_at: new Date().toISOString() },
  });
  check(!touched(fakePaid), "le caissier marque une facture payée sans encaissement : refusé");
  const shrink = await asCaissier(`/rest/v1/payments?org_id=eq.${orgA}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { amount: 1 },
  });
  check(!touched(shrink), "le caissier diminue un encaissement déjà saisi : refusé");
  const forgedIssued = await asCaissier("/rest/v1/invoices", {
    method: "POST",
    body: {
      org_id: orgA,
      type: "invoice",
      status: "sent",
      number: "FAC-2026-9999",
      snapshot: { organization: { name: "Faux" } },
      issue_date: today,
      due_date: today,
      currency: "XOF",
    },
  });
  check(!forgedIssued.ok, "le caissier crée une facture déjà émise, numéro au choix : refusé");
  const [draft] = must(
    await asCaissier("/rest/v1/invoices", {
      method: "POST",
      prefer: "return=representation",
      body: { org_id: orgA, type: "invoice", issue_date: today, due_date: today, currency: "XOF" },
    }),
    "brouillon du caissier (contrôle du test)",
  );
  const forgedNumber = await asCaissier(`/rest/v1/invoices?id=eq.${draft.id}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { status: "sent", number: "FAC-2026-9998", snapshot: { organization: { name: "Faux" } } },
  });
  check(!touched(forgedNumber), "le caissier émet un brouillon hors séquence : refusé");
  const editDraft = await asCaissier(`/rest/v1/invoices?id=eq.${draft.id}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { notes: "Livraison demain" },
  });
  check(touched(editDraft), "le caissier modifie son brouillon (contrôle du test)");
  // Le parcours normal doit rester ouvert : ligne, émission, annulation.
  must(
    await asCaissier("/rest/v1/invoice_items", {
      method: "POST",
      body: { invoice_id: draft.id, position: 0, description: "Article", quantity: 1, unit_price: 500, tax_rate: 0 },
    }),
    "ligne du caissier (contrôle du test)",
  );
  const issued = await asCaissier("/rest/v1/rpc/issue_invoice", {
    method: "POST",
    body: { p_invoice: draft.id },
  });
  check(issued.ok, "le caissier émet par MaMaFacture (contrôle du test)", JSON.stringify(issued.data));
  const cancelIssued = await asCaissier(`/rest/v1/invoices?id=eq.${draft.id}`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { status: "cancelled", cancelled_at: new Date().toISOString() },
  });
  check(touched(cancelIssued), "annuler une facture émise reste possible (contrôle du test)");

  const [state] = must(
    await admin(`/rest/v1/invoices?select=status,amount_paid&id=eq.${invoice.id}`),
    "relecture de la facture",
  );
  const [pay] = must(await admin(`/rest/v1/payments?select=amount&org_id=eq.${orgA}`), "relecture");
  const roles = must(
    await admin(`/rest/v1/memberships?select=user_id,role&org_id=eq.${orgA}`),
    "relecture des rôles",
  );
  check(
    state.status === "partially_paid" &&
      state.amount_paid === 4000 &&
      pay.amount === 4000 &&
      roles.find((r) => r.user_id === a.id)?.role === "owner" &&
      roles.find((r) => r.user_id === adminA.id)?.role === "admin",
    "rôles, statut et montants de A sont intacts",
    JSON.stringify({ state, pay, roles }),
  );

  console.log("\nUn visiteur non connecté :");
  for (const [table, filter] of [
    ["organizations", `id=eq.${orgA}`],
    ["clients", `org_id=eq.${orgA}`],
    ["invoices", `org_id=eq.${orgA}`],
    ["payments", `org_id=eq.${orgA}`],
  ]) {
    const result = await call(`/rest/v1/${table}?select=*&${filter}`);
    const leaked = result.ok && Array.isArray(result.data) && result.data.length > 0;
    check(!leaked, `${table} : rien de visible sans connexion`);
  }
}

async function cleanup() {
  // Supprimer la boutique emporte tout en cascade (migration 20261210120000).
  for (const org of created.orgs) {
    const result = await admin(`/rest/v1/organizations?id=eq.${org}`, { method: "DELETE" });
    if (!result.ok)
      console.error(`  ! boutique ${org} non supprimée : ${JSON.stringify(result.data)}`);
  }
  for (const user of created.users) {
    const result = await admin(`/auth/v1/admin/users/${user}`, { method: "DELETE" });
    if (!result.ok)
      console.error(`  ! compte ${user} non supprimé : ${JSON.stringify(result.data)}`);
  }
}

let crashed = null;
try {
  await main();
} catch (error) {
  crashed = error;
} finally {
  console.log("\nNettoyage…");
  await cleanup();
}

if (crashed) {
  console.error(`\nLe test n'a pas pu aller au bout : ${crashed.message}`);
  process.exit(2);
}
const failed = results.filter((result) => !result.ok);
console.log(
  failed.length === 0
    ? `\n✓ Isolation vérifiée : ${results.length} contrôles, aucune fuite.`
    : `\n✗ ${failed.length} contrôle(s) en échec sur ${results.length}.`,
);
process.exit(failed.length === 0 ? 0 : 1);
