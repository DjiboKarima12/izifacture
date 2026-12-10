import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Mentions légales",
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegalesPage() {
  return (
    <LegalPage title="Mentions légales">
      <h2>Éditeur</h2>
      <p>
        MaMaFacture est un service édité par <strong>Barke Technologie</strong>, dont le siège est à
        Niamey, au Niger.
      </p>
      <ul>
        <li>
          Email : <a href="mailto:barketechnologie@gmail.com">barketechnologie@gmail.com</a>
        </li>
        <li>
          WhatsApp : <a href="https://wa.me/22789353500">+227 89 35 35 00</a>
        </li>
        <li>Site : facture.barketechnologie.com</li>
      </ul>

      <h2>Hébergement</h2>
      <ul>
        <li>
          <strong>Application</strong> : serveur loué chez Hostinger International Ltd., 61 Lordou
          Vironos Street, 6023 Larnaca, Chypre.
        </li>
        <li>
          <strong>Base de données</strong> : Supabase Inc., données conservées dans sa région Union
          européenne (Irlande).
        </li>
        <li>
          <strong>Envoi des emails</strong> : Resend, depuis le domaine barketechnologie.com.
        </li>
      </ul>

      <h2>Propriété</h2>
      <p>
        Le nom MaMaFacture, le logo et le contenu de ce site appartiennent à Barke Technologie. Les
        factures, clients et produits que vous saisissez restent les vôtres : voir la{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>Contact</h2>
      <p>
        Pour toute question sur le service ou sur ces mentions, écrivez à{" "}
        <a href="mailto:barketechnologie@gmail.com">barketechnologie@gmail.com</a> ou sur WhatsApp.
      </p>
    </LegalPage>
  );
}
