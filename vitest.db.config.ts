import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Tests contre la VRAIE base Supabase (`npm run test:db`).
 *
 * À part de `npm test` exprès : ceux-ci demandent le réseau et les clés de
 * `.env.local`, créent puis suppriment une boutique jetable, et ne doivent pas
 * tourner à chaque sauvegarde de fichier.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd()),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.db.ts"],
    testTimeout: 60_000,
  },
});
