import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

/**
 * Next 16 a retiré `next lint` : ESLint se lance directement (`npm run lint`),
 * avec la configuration « plate » qui remplace `.eslintrc.json`.
 */
export default defineConfig([
  ...nextVitals,
  {
    rules: {
      /*
       * Deux règles pensées pour le React Compiler, que le projet n'utilise
       * pas. Elles signalent des motifs voulus ici : lire `localStorage` après
       * le montage (il n'existe pas au rendu serveur), remettre un formulaire
       * à zéro à l'ouverture d'une fenêtre, modifier l'apparence de la page
       * dans un clic. Gardées en avertissement pour rester visibles.
       */
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  globalIgnores([".next/**", "node_modules/**", "next-env.d.ts", "public/**"]),
]);
