import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/marketing/legal-page";
import { formatAmount } from "@/lib/money";
import { FREE_MONTHLY_QUOTA, TRIAL_DAYS } from "@/lib/plan";
import { premiumPrice } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  alternates: { canonical: "/conditions" },
};

/**
 * Durée d'essai, quota et prix sont LUS dans le code (`lib/plan`,
 * `lib/pricing`) : changer un prix ne peut pas laisser ici un chiffre périmé.
 */
export default function ConditionsPage() {
  const mensuel = formatAmount(premiumPrice("monthly"), "XOF");
  const annuel = formatAmount(premiumPrice("annual"), "XOF");

  return (
    <LegalPage title="Conditions d'utilisation et de vente">
      <p>
        Ces conditions s&apos;appliquent à toute personne qui crée un compte sur MaMaFacture,
        service de facturation édité par Barke Technologie (voir les{" "}
        <Link href="/mentions-legales">mentions légales</Link>). Créer un compte vaut acceptation.
      </p>

      <h2>1. Le service</h2>
      <p>
        MaMaFacture permet de créer des factures, devis, avoirs et reçus, d&apos;enregistrer les
        encaissements et de suivre son activité. Le service est fourni en ligne, sans installation
        obligatoire.
      </p>

      <h2>2. L&apos;essai gratuit</h2>
      <ul>
        <li>
          Chaque nouvelle boutique dispose de <strong>{TRIAL_DAYS} jours d&apos;essai</strong>{" "}
          gratuits, limités à {FREE_MONTHLY_QUOTA} factures émises par mois.
        </li>
        <li>
          À la fin de l&apos;essai, l&apos;émission de nouvelles factures et de nouveaux devis
          s&apos;arrête. Vos données restent consultables, et un avoir peut toujours corriger une
          facture déjà émise.
        </li>
        <li>
          L&apos;essai ne demande aucun moyen de paiement et ne se transforme jamais seul en
          abonnement payant.
        </li>
      </ul>

      <h2>3. L&apos;abonnement Premium</h2>
      <ul>
        <li>
          Prix : <strong>{mensuel} par mois</strong>, ou <strong>{annuel} par an</strong> (douze
          mois pour le prix de dix).
        </li>
        <li>
          Paiement par Mobile Money. L&apos;abonnement est activé dès réception du paiement, pour la
          période payée.
        </li>
        <li>
          <strong>Aucun renouvellement automatique</strong> : vous êtes prévenu par email avant
          l&apos;échéance, et vous choisissez de renouveler ou non. Sans renouvellement, le compte
          revient aux conditions de l&apos;essai terminé, sans perte de données.
        </li>
        <li>
          Une période payée et activée n&apos;est pas remboursée. En cas d&apos;interruption du
          service de notre fait, la période perdue est prolongée d&apos;autant.
        </li>
        <li>
          Un changement de prix est annoncé au moins 30 jours à l&apos;avance et ne s&apos;applique
          qu&apos;au renouvellement suivant.
        </li>
      </ul>

      <h2>4. Vos responsabilités</h2>
      <ul>
        <li>
          Les informations portées sur vos documents (identité, numéro fiscal, prix, taux de TVA)
          sont les vôtres. Vous restez responsable de leur exactitude et de vos obligations fiscales
          et comptables.
        </li>
        <li>
          Gardez votre mot de passe pour vous. Les actions faites depuis votre compte ou par les
          membres que vous y invitez sont réputées faites par votre boutique.
        </li>
        <li>
          N&apos;utilisez pas le service pour établir de faux documents, ni pour une activité
          illégale : le compte serait suspendu.
        </li>
      </ul>

      <h2>5. Documents émis</h2>
      <p>
        Comme l&apos;exige la bonne tenue d&apos;une comptabilité, une facture émise ne se modifie
        plus et sa numérotation se suit sans trou. Une erreur se corrige par un avoir.
      </p>

      <h2>6. Disponibilité</h2>
      <p>
        Nous faisons le nécessaire pour que le service reste accessible et que vos données soient
        sauvegardées chaque nuit. Une interruption reste possible (maintenance, panne d&apos;un
        prestataire, coupure de réseau) ; nous ne pouvons pas être tenus responsables d&apos;une
        perte d&apos;activité qui en découlerait. Exportez régulièrement vos factures.
      </p>

      <h2>7. Vos données</h2>
      <p>
        Vos données vous appartiennent. Leur traitement est décrit dans la{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>. Vous pouvez fermer votre
        compte à tout moment en nous écrivant.
      </p>

      <h2>8. Modification des conditions</h2>
      <p>
        Ces conditions peuvent évoluer. Une modification importante vous est signalée par email ou
        dans l&apos;application avant d&apos;entrer en vigueur.
      </p>

      <h2>9. Droit applicable</h2>
      <p>
        Ces conditions relèvent du droit nigérien. En cas de désaccord, nous cherchons d&apos;abord
        une solution amiable ; à défaut, les tribunaux de Niamey sont compétents.
      </p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:barketechnologie@gmail.com">barketechnologie@gmail.com</a> · WhatsApp{" "}
        <a href="https://wa.me/22789353500">+227 89 35 35 00</a>
      </p>
    </LegalPage>
  );
}
