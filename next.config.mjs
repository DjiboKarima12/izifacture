import { execSync } from "node:child_process";

/**
 * Identifiant de la version : le commit Git construit.
 *
 * PAS `Date.now()` : `next build` évalue ce fichier plusieurs fois (serveur,
 * navigateur), à quelques secondes d'écart. Chaque passe figeait une heure
 * différente, le serveur et le navigateur ne s'accordaient jamais, et le
 * bandeau « Nouvelle version » s'affichait en permanence. Le commit, lui, est
 * le même à chaque évaluation.
 */
function buildId() {
  try {
    return execSync("git rev-parse --short=12 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    // Sans Git, pas de comparaison possible : le bandeau reste muet.
    return "";
  }
}

/**
 * En-têtes de sécurité, sur toutes les réponses.
 *
 * - HSTS : le navigateur ne retente plus jamais le site en HTTP clair, où un
 *   réseau Wi-Fi piégé pourrait lire la session.
 * - frame-ancestors / X-Frame-Options : aucun autre site ne peut afficher
 *   l'application dans un cadre invisible pour faire cliquer à l'insu de
 *   l'utilisateur (« Émettre », « Supprimer »).
 * - nosniff : un fichier servi n'est jamais réinterprété comme du script.
 * - Permissions-Policy : ni caméra, ni micro, ni position. La douchette est
 *   un lecteur USB qui tape comme un clavier, elle n'a besoin d'aucun droit.
 *
 * Pas de CSP stricte sur les scripts : Next 14 injecte des scripts en ligne,
 * et une politique mal réglée casserait l'application sans bruit.
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    // Pas d'`object-src 'none'` : il peut empêcher le navigateur d'afficher les PDF
    // servis en ligne (reçus, lien /f/ envoyé au client).
    value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  env: {
    // Figé dans le code AU BUILD, côté navigateur comme côté serveur. Une
    // fenêtre restée ouverte garde l'ancien ; /api/version renvoie celui du
    // serveur redémarré. S'ils diffèrent, une nouvelle version est en ligne
    // (components/layout/update-banner.tsx).
    NEXT_PUBLIC_BUILD_ID: buildId(),
  },
};

export default nextConfig;
