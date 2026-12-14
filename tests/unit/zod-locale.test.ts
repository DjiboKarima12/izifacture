import { describe, expect, it } from "vitest";

import { clientInputSchema } from "@/lib/domain/schemas";

describe("messages de validation", () => {
  it("restent en français quand aucun message explicite n'est prévu", () => {
    const result = clientInputSchema.safeParse({});
    expect(result.success).toBe(false);
    const message = result.success ? "" : result.error.issues[0]!.message;
    expect(message).not.toMatch(/Invalid input|expected/);
    expect(message).toMatch(/invalide|attendu/i);
  });

  it("gardent les messages écrits pour l'utilisateur", () => {
    const result = clientInputSchema.safeParse({ name: "" });
    expect(result.success ? "" : result.error.issues[0]!.message).toBe(
      "Le nom du client est requis",
    );
  });
});
