import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InvoiceDetailActions } from "@/components/invoices/invoice-detail-actions";
import { PaymentsCard } from "@/components/invoices/payments-card";
import { PrintPageSize } from "@/components/invoices/print-page-size";
import { ReceiptCard } from "@/components/invoices/receipt-card";
import { InvoicePreview } from "@/components/invoices/invoice-preview";
import { getSession } from "@/lib/auth/session";
import { repositories } from "@/lib/data";
import { formatAmount, formatQuantity } from "@/lib/money";
import { formatDate, formatDateLong } from "@/lib/dates";
import { deriveDisplayStatus } from "@/lib/status";
import {
  publicDocumentUrl,
  reminderMessage,
  shareMessage,
  whatsappPhone,
  whatsappUrl,
} from "@/lib/share";
import { siteUrl } from "@/lib/site";
import { amountDue } from "@/lib/tax";
export const metadata: Metadata = { title: "Facture" };

export default async function InvoiceDetailPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = await paramsPromise;
  const session = await getSession();
  const invoice = await repositories.invoices.get(session.orgId, params.id);

  // 404 plutôt que 403 : on ne confirme pas l'existence d'une facture qui
  // appartiendrait à une autre organisation.
  if (!invoice) notFound();

  const [payments, events, creditNotes, parent] = await Promise.all([
    repositories.payments.listForInvoice(session.orgId, invoice.id),
    repositories.invoices.listEvents(session.orgId, invoice.id),
    // Les avoirs qui corrigent cette facture, et la facture qu'un avoir
    // corrige : sans ce lien, un avoir créé était introuvable.
    invoice.type === "invoice"
      ? repositories.invoices
          .list(session.orgId, { type: "credit_note", parentInvoiceId: invoice.id, pageSize: 20 })
          .then((result) => result.rows)
      : Promise.resolve([]),
    invoice.parentInvoiceId
      ? repositories.invoices.get(session.orgId, invoice.parentInvoiceId)
      : Promise.resolve(null),
  ]);

  const back =
    invoice.type === "quote"
      ? { href: "/quotes", label: "Retour aux devis" }
      : invoice.type === "credit_note"
        ? { href: "/invoices?vue=avoirs", label: "Retour aux avoirs" }
        : { href: "/invoices", label: "Retour aux factures" };

  const remaining = amountDue(invoice.total, invoice.amountPaid);
  const currency = invoice.currency;
  // Le snapshot fait foi dès l'émission : c'est ce que le client a reçu.
  const client = invoice.snapshot?.client ?? invoice.client;
  const issuer = invoice.snapshot?.organization ?? session.organization;

  /**
   * Ventilation de la TVA reconstruite à partir des montants STOCKÉS de chaque
   * ligne, sans les recalculer : sur un document émis, ce qui a été enregistré
   * fait foi, même si les règles de calcul évoluaient ensuite.
   */
  const taxBuckets = new Map<number, { rate: number; base: number; tax: number }>();
  for (const item of invoice.items) {
    const bucket = taxBuckets.get(item.taxRate) ?? { rate: item.taxRate, base: 0, tax: 0 };
    bucket.base += item.lineSubtotal;
    bucket.tax += item.lineTax;
    taxBuckets.set(item.taxRate, bucket);
  }

  /**
   * Envoi et relance par WhatsApp. Un brouillon n'a ni numéro ni lien public
   * (le dépôt le refuse) : rien à partager. La relance n'existe que pour une
   * facture émise dont il reste quelque chose à encaisser.
   */
  const displayStatus = deriveDisplayStatus(invoice);
  let share: { sendUrl: string; reminderUrl: string | null } | null = null;
  if (invoice.status !== "draft" && invoice.number) {
    const host = (await headers()).get("host");
    const origin = host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : null;
    const doc = {
      type: invoice.type,
      number: invoice.number,
      total: invoice.total,
      remaining,
      currency,
      clientName: client?.name ?? null,
      issuerName: issuer.name,
      url: publicDocumentUrl(siteUrl(origin), invoice.publicToken),
    };
    const phone = whatsappPhone(client?.phone, client?.country, issuer.country);
    const relancable =
      invoice.type === "invoice" &&
      remaining > 0 &&
      (invoice.status === "sent" || invoice.status === "partially_paid");
    share = {
      sendUrl: whatsappUrl(phone, shareMessage(doc)),
      reminderUrl: relancable
        ? whatsappUrl(phone, reminderMessage({ ...doc, overdue: displayStatus === "overdue" }))
        : null,
    };
  }

  const storedTotals = {
    subtotal: invoice.subtotal,
    discountTotal: invoice.discountTotal,
    taxTotal: invoice.taxTotal,
    total: invoice.total,
    taxBreakdown: [...taxBuckets.values()].sort((a, b) => a.rate - b.rate),
  };

  /**
   * Le ticket, construit une seule fois et rendu DEUX fois : dans la carte
   * « Reçu » à l'écran, et dans la copie dédiée à l'impression. Deux blocs JSX
   * séparés finiraient par diverger, et le client recevrait autre chose que ce
   * qu'on lui a montré.
   */
  const receipt = (
    <InvoicePreview
      issuer={issuer}
      client={client}
      currency={currency}
      type={invoice.type}
      number={invoice.number ?? "Brouillon"}
      issueDate={invoice.issueDate}
      dueDate={invoice.dueDate}
      lines={invoice.items.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        lineSubtotal: item.lineSubtotal,
        lineTotal: item.lineTotal,
      }))}
      totals={storedTotals}
      notes={invoice.notes ?? ""}
      amountPaid={invoice.amountPaid}
      payments={payments.map((payment) => ({
        method: payment.method,
        amount: payment.amount,
        tendered: payment.tendered,
      }))}
    />
  );

  return (
    <PageShell className="pt-0">
      <Link
        href={back.href}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground print:hidden"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="tabular text-xl font-bold tracking-tight">
              {invoice.number ?? "Brouillon"}
            </h1>
            <StatusBadge status={displayStatus} type={invoice.type} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {client?.name ?? "—"} · {invoice.type === "invoice" ? "émise" : "émis"} le{" "}
            {formatDateLong(invoice.issueDate)}
          </p>
          {parent ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Avoir sur la facture{" "}
              <Link
                href={`/invoices/${parent.id}`}
                className="tabular font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {parent.number ?? "brouillon"}
              </Link>
            </p>
          ) : null}
          {creditNotes.length > 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {creditNotes.length > 1 ? "Avoirs" : "Avoir"} :{" "}
              {creditNotes.map((note, index) => (
                <span key={note.id}>
                  {index > 0 ? ", " : null}
                  <Link
                    href={`/invoices/${note.id}`}
                    className="tabular font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {note.number ?? "brouillon"}
                  </Link>
                </span>
              ))}
            </p>
          ) : null}
        </div>

        <InvoiceDetailActions
          className="print:hidden"
          invoiceId={invoice.id}
          type={invoice.type}
          status={invoice.status}
          remaining={remaining}
          currency={currency}
          share={share}
        />
      </div>

      {/*
        Feuille imprimée : le document seul, et rien d'autre.
        L'interface d'écran (5 cartes empilées, sans en-tête d'entreprise)
        débordait sur trois pages et ne ressemblait pas à une facture.

        Il reste dans le flux, écrasé par `h-0 overflow-hidden` : masqué par
        `hidden`, sa hauteur vaudrait zéro et la page imprimée retomberait
        en A4, faute de mesure.
      */}
      <PrintPageSize targetId="invoice-document" />
      <div
        id="invoice-document"
        aria-hidden
        className="h-0 overflow-hidden print:h-auto print:overflow-visible"
      >
        {receipt}
      </div>

      {/* `min-w-0` : un élément de grille s'élargit par défaut à la largeur de
          son contenu — le tableau des lignes poussait la carte hors de l'écran
          du téléphone au lieu de défiler à l'intérieur. */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3 print:hidden [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-4">
            <h2 className="text-base font-semibold">Lignes</h2>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Désignation</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Qté</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">P.U.</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">TVA</TableHead>
                  <TableHead className="pr-6 text-right">Total HT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="pl-6 font-medium">
                      {item.description}
                      {/* Sur téléphone, la quantité et le prix unitaire passent sous la désignation. */}
                      <span className="tabular mt-0.5 block whitespace-nowrap text-xs font-normal text-muted-foreground sm:hidden">
                        {formatQuantity(item.quantity)} × {formatAmount(item.unitPrice, currency)}
                      </span>
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-right sm:table-cell">
                      {formatQuantity(item.quantity)}
                    </TableCell>
                    <TableCell className="tabular hidden whitespace-nowrap text-right text-muted-foreground sm:table-cell">
                      {formatAmount(item.unitPrice, currency)}
                    </TableCell>
                    <TableCell className="tabular hidden text-right text-muted-foreground sm:table-cell">
                      {item.taxRate} %
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap pr-6 text-right font-medium">
                      {formatAmount(item.lineSubtotal, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <dl className="space-y-2 border-t border-border px-6 py-5 text-sm">
              <Row label="Total HT" value={formatAmount(invoice.subtotal, currency)} />
              {invoice.discountTotal > 0 ? (
                <Row label="Remise" value={`− ${formatAmount(invoice.discountTotal, currency)}`} />
              ) : null}
              <Row label="TVA" value={formatAmount(invoice.taxTotal, currency)} />
              <div className="flex items-center justify-between border-t border-border pt-2.5 text-base">
                <dt className="font-semibold">Total TTC</dt>
                <dd className="tabular font-bold">{formatAmount(invoice.total, currency)}</dd>
              </div>
              {invoice.amountPaid > 0 ? (
                <>
                  <Row label="Déjà encaissé" value={formatAmount(invoice.amountPaid, currency)} />
                  <Row label="Reste dû" value={formatAmount(remaining, currency)} />
                </>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <h2 className="text-base font-semibold">Client</h2>
            </CardHeader>
            <CardContent className="space-y-1 pb-6 text-sm">
              <p className="font-medium">{client?.name ?? "—"}</p>
              {[
                client?.email,
                client?.phone,
                client?.addressLine,
                [client?.city, client?.country].filter(Boolean).join(", ") || null,
                client?.taxId,
              ]
                .filter(Boolean)
                .map((line) => (
                  <p key={line} className="text-muted-foreground">
                    {line}
                  </p>
                ))}
              {invoice.snapshot ? (
                <p className="pt-2 text-xs text-muted-foreground">
                  Coordonnées figées à l&apos;émission.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <h2 className="text-base font-semibold">Dates</h2>
            </CardHeader>
            <CardContent className="pb-6 text-sm">
              {/* Des paires libellé / valeur : une liste de définitions, que le
                  lecteur d'écran annonce comme telle. */}
              <dl className="space-y-2">
                <Row label="Émission" value={formatDate(invoice.issueDate)} />
                <Row label="Échéance" value={formatDate(invoice.dueDate)} />
              </dl>
            </CardContent>
          </Card>

          <PaymentsCard
            invoiceId={invoice.id}
            status={invoice.status}
            payments={payments}
            remaining={remaining}
            currency={currency}
          />

          {/*
            Placé JUSTE APRÈS les encaissements : c'est là qu'on regarde après
            avoir saisi un versement, et le reçu qu'on redonne au client en
            porte aussitôt le nouveau reste dû.
          */}
          <ReceiptCard invoiceId={invoice.id} documentType={invoice.type}>
            {receipt}
          </ReceiptCard>

          {events.length > 0 ? (
            <Card>
              <CardHeader className="pb-3">
                <h2 className="text-base font-semibold">Historique</h2>
              </CardHeader>
              <CardContent className="pb-6 text-sm">
                <ul className="space-y-1.5 text-muted-foreground">
                  {events.map((event) => (
                    <li key={event.id}>
                      {EVENT_LABELS[event.type] ?? event.type} ·{" "}
                      {formatDate(event.createdAt.slice(0, 10))}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </PageShell>
  );
}

const EVENT_LABELS: Record<string, string> = {
  created: "Créée",
  issued: "Émise",
  sent: "Envoyée au client",
  viewed: "Consultée par le client",
  payment_recorded: "Encaissement enregistré",
  paid: "Soldée",
  cancelled: "Annulée",
  reminder_sent: "Relance envoyée",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular font-medium">{value}</dd>
    </div>
  );
}
