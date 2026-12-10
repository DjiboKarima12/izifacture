import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  alternates: { canonical: "/confidentialite" },
};

/**
 * Chaque affirmation de cette page décrit ce que fait VRAIMENT le code :
 * aucun outil de mesure d'audience, aucune publicité, des cookies de session
 * seulement. Toute évolution de ces points (analyse d'audience, nouveau
 * prestataire) doit être reportée ici dans le même lot.
 */
export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité">
      <p>
        MaMaFacture sert à tenir la facturation de votre commerce. Ces données sont sensibles : elles
        disent ce que vous vendez, à qui, et combien. Cette page explique ce que nous en faisons — et
        surtout ce que nous n&apos;en faisons pas.
      </p>

      <h2>Qui est responsable</h2>
      <p>
        Barke Technologie, à Niamey (Niger), édite le service. Pour les informations de vos propres
        clients que vous saisissez (nom, téléphone, adresse), c&apos;est vous qui décidez de leur
        usage ; nous les conservons et les traitons pour votre compte, uniquement pour faire
        fonctionner le service.
      </p>

      <h2>Ce que nous conservons</h2>
      <ul>
        <li>
          <strong>Votre compte</strong> : nom, adresse email, mot de passe (jamais stocké en clair).
        </li>
        <li>
          <strong>Votre boutique</strong> : nom, adresse, numéro fiscal, logo, réglages.
        </li>
        <li>
          <strong>Votre activité</strong> : clients, produits, factures, devis, avoirs et
          encaissements.
        </li>
        <li>
          <strong>Votre abonnement</strong> : formule, dates de début et de fin.
        </li>
      </ul>

      <h2>Ce que nous ne faisons pas</h2>
      <ul>
        <li>Aucune publicité, et aucune revente ni location de vos données, à qui que ce soit.</li>
        <li>Aucun outil de mesure d&apos;audience ni de pistage sur le site.</li>
        <li>
          Aucune consultation de vos factures par notre équipe, sauf à votre demande pour vous aider
          (support).
        </li>
      </ul>

      <h2>Qui y a accès</h2>
      <ul>
        <li>
          <strong>Vous et les membres de votre boutique</strong>, selon le rôle que vous leur donnez.
          Chaque boutique est cloisonnée dans la base de données : une boutique ne peut pas lire les
          données d&apos;une autre.
        </li>
        <li>
          <strong>Le client à qui vous envoyez un lien de facture</strong> : ce lien, long et
          impossible à deviner, affiche ce seul document. Ne le partagez qu&apos;avec son
          destinataire.
        </li>
        <li>
          <strong>Nos prestataires techniques</strong>, pour faire tourner le service : Supabase
          (base de données, en Union européenne), Hostinger (serveur de l&apos;application) et
          Resend (envoi des emails). Voir les{" "}
          <Link href="/mentions-legales">mentions légales</Link>.
        </li>
      </ul>

      <h2>Les emails que nous envoyons</h2>
      <p>
        Uniquement des messages liés à votre compte : confirmation de l&apos;adresse, nouveau mot de
        passe, bienvenue, et rappels avant la fin de votre essai ou de votre abonnement. Aucune
        lettre commerciale.
      </p>

      <h2>Cookies et stockage du navigateur</h2>
      <p>
        Un cookie de session vous garde connecté ; sans lui, l&apos;application ne fonctionne pas.
        Le navigateur retient aussi quelques préférences sur votre appareil (thème clair ou sombre,
        nouveautés déjà lues, application installée). Rien de tout cela ne sert à vous suivre.
      </p>

      <h2>Sécurité et sauvegardes</h2>
      <p>
        Les échanges sont chiffrés (HTTPS). Une copie de sauvegarde de la base est faite chaque nuit
        et gardée 14 jours, puis effacée.
      </p>

      <h2>Durée de conservation</h2>
      <p>
        Vos données restent tant que votre compte existe, y compris après la fin d&apos;un
        abonnement : vos factures restent consultables. La réglementation vous impose en général de
        garder vos pièces comptables plusieurs années — pensez à les exporter avant de demander la
        suppression de votre compte.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez à tout moment consulter vos données dans l&apos;application, les exporter (export
        Excel des factures et des encaissements, PDF de chaque document), les corriger, ou demander
        la suppression complète de votre compte en écrivant à{" "}
        <a href="mailto:barketechnologie@gmail.com">barketechnologie@gmail.com</a>. La suppression
        est faite sous 30 jours ; les sauvegardes qui contiennent encore vos données disparaissent
        d&apos;elles-mêmes dans les 14 jours suivants.
      </p>
      <p>
        Ces droits s&apos;exercent dans le cadre de la loi nigérienne n° 2017-28 du 3 mai 2017
        relative à la protection des données à caractère personnel. En cas de désaccord, vous pouvez
        saisir la Haute Autorité de Protection des Données à caractère Personnel (HAPDP).
      </p>
    </LegalPage>
  );
}
