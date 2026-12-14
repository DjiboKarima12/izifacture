import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { FREE_MONTHLY_QUOTA, TRIAL_DAYS, TRIAL_LAUNCH } from "@/lib/plan";

/**
 * La base rejoue la règle de l'essai (migration 20261214130000) pour qu'on ne
 * puisse pas la contourner en appelant `issue_invoice` directement. Les deux
 * copies doivent dire la même chose : changer la durée de l'essai ou le quota
 * dans lib/plan.ts sans écrire de migration ferait échouer ce test.
 */
const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261214130000_enforce_issue_allowance.sql"),
  "utf8",
);

describe("règle de l'essai : lib/plan.ts ↔ base", () => {
  it("même durée d'essai", () => {
    expect(sql).toContain(`interval '${TRIAL_DAYS} days'`);
  });

  it("même date de lancement de l'essai", () => {
    const launch = new Date(TRIAL_LAUNCH).toISOString().replace("T", " ").replace(".000Z", "+00");
    expect(sql).toContain(`timestamptz '${launch}'`);
  });

  it("même quota mensuel", () => {
    expect(sql).toContain(`v_used >= ${FREE_MONTHLY_QUOTA}`);
  });
});
