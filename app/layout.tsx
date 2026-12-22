import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Inter, Outfit, Source_Serif_4 } from "next/font/google";
import { InstallPrompt } from "@/components/layout/install-prompt";
import { UpdateBanner } from "@/components/layout/update-banner";
import { siteUrl } from "@/lib/site";
import "./globals.css";

/**
 * Les quatre familles sont chargées d'emblée, pas à la demande.
 *
 * `next/font` télécharge et auto-héberge au BUILD : rien ne part vers Google au
 * moment où l'utilisateur change de police, et il n'y a donc aucun délai entre
 * le clic et le changement. Le prix est quelques dizaines de kilo-octets de plus
 * au premier chargement, ce qui se paie une fois.
 *
 * `--font-sans` désigne Inter par défaut ; `globals.css` la rebranche selon
 * l'attribut `data-font`.
 */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

/**
 * Seule Inter est préchargée. Les trois autres ne servent qu'à qui les choisit
 * dans Apparence : les précharger faisait télécharger ~100 Ko de polices
 * inutiles à chaque première visite — 40 % du poids d'une page, sur des
 * connexions où chaque Ko se paie. Sans préchargement, le navigateur ne les
 * récupère que si `data-font` les met en usage.
 */
const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  preload: false,
});

const serif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  preload: false,
});

/** Dessinée pour la basse vision : les lettres proches sont rendues dissemblables. */
const lisible = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lisible",
  display: "swap",
  preload: false,
});

/**
 * `metadataBase` rend absolues les adresses d'aperçu : WhatsApp et Facebook
 * ignorent une image donnée en chemin relatif, et le lien partagé s'affiche
 * alors sans visuel.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "MaMaFacture",
    template: "%s · MaMaFacture",
  },
  description: "La facturation simple pour les entrepreneurs africains.",
  // Le manifeste rend le site INSTALLABLE : Chrome et Edge proposent alors de
  // le poser sur le bureau, où il s'ouvre dans sa propre fenêtre, sans barre
  // d'adresse. Il vit dans public/ en JSON, couleurs comprises.
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "MaMaFacture",
    images: [{ url: "/og-v4.png", width: 1200, height: 630, alt: "MaMaFacture" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-v4.png"] },
};

/**
 * Applique clair/sombre, la palette et la taille de texte AVANT le premier rendu.
 *
 * Sans ce script, la page s'afficherait une fraction de seconde dans les
 * réglages par défaut avant de basculer à l'hydratation — un clignotement
 * d'autant plus voyant que l'écart est grand entre « Papier » clair et
 * « Ardoise » sombre.
 *
 * Chaque réglage est lu dans son propre `try` : une préférence corrompue ne doit
 * pas empêcher les autres de s'appliquer. Et tout est enveloppé, car
 * `localStorage` lui-même lève une exception en navigation privée sur certains
 * navigateurs — l'application doit s'ouvrir quand même.
 */
const THEME_SCRIPT = `
try {
  var stored = localStorage.getItem('izifacture-theme');
  var dark = stored ? stored === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (dark) document.documentElement.classList.add('dark');
} catch (e) {}
try {
  var raw = localStorage.getItem('mamafacture-appearance');
  if (raw) {
    var a = JSON.parse(raw);
    var themes = ['sable','ardoise','papier','indigo','comptoir'];
    if (themes.indexOf(a.theme) > 0) document.documentElement.dataset.theme = a.theme;
    var accents = ['vert','teal','bleu','indigo','violet','rose','ambre','ardoise'];
    if (accents.indexOf(a.accent) > 0) document.documentElement.dataset.accent = a.accent;
    var fonts = ['inter','outfit','serif','lisible'];
    if (fonts.indexOf(a.font) > 0) document.documentElement.dataset.font = a.font;
    var scales = [90,100,112,125];
    if (scales.indexOf(a.textScale) > -1 && a.textScale !== 100) {
      document.documentElement.style.fontSize = a.textScale + '%';
    }
  }
} catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${inter.variable} ${outfit.variable} ${serif.variable} ${lisible.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans">
        {children}
        <InstallPrompt />
        <UpdateBanner />
      </body>
    </html>
  );
}
