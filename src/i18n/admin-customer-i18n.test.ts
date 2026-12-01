/**
 * i18n coverage for the customer workspace.
 *
 * Every `adminCustomer.*` key referenced by the customer components must exist
 * in BOTH dictionaries (EN + AR) so no raw key leaks in either language, and
 * no EN-only fallback is silently relied upon.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { en } from "./locales/en";
import { ar } from "./locales/ar";

const sources = [
  "../components/customer/customer-ui.tsx",
  "../components/customer/customer-panels.tsx",
  "../components/customer/customer-workspace.tsx",
  "../routes/_authenticated/admin/customers.$id.tsx",
].map((relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8"));

/** Literal (non-interpolated) keys; dynamic `foo.${x}` families are checked separately. */
const literalKeys = new Set<string>();
for (const source of sources) {
  const re = /adminCustomer\.[A-Za-z0-9_.]+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    const raw = match[0];
    if (raw.endsWith(".")) continue; // dynamic `prefix.${x}` family — checked below
    literalKeys.add(raw.replace(/\.$/, ""));
  }
}

/** Dynamic key families built with template literals in the components. */
const DYNAMIC_FAMILIES: Array<{ prefix: string; values: string[] }> = [
  {
    prefix: "adminCustomer.tab.",
    values: [
      "overview",
      "profile",
      "wallet",
      "investments",
      "investmentRequests",
      "transactions",
      "payments",
      "kyc",
      "profits",
      "notifications",
      "support",
      "documents",
      "activity",
    ],
  },
  { prefix: "adminCustomer.statusAction.", values: ["active", "suspended", "inactive"] },
  { prefix: "adminCustomer.investments.sub.", values: ["holdings", "orders"] },
  {
    prefix: "adminCustomer.investmentAction.",
    values: ["under_review", "approved", "rejected", "cancelled", "invested", "failed"],
  },
  { prefix: "adminCustomer.kyc.document.", values: ["front", "back", "selfie"] },
  { prefix: "adminCustomer.transactionType.", values: [] },
  { prefix: "adminCustomer.notificationType.", values: [] },
  { prefix: "adminCustomer.paymentType.", values: [] },
  { prefix: "adminCustomer.entity.", values: [] },
];

const SUPPORT_STATUSES = ["open", "in_progress", "waiting_for_investor", "resolved", "closed"];

describe("admin customer i18n", () => {
  it("every referenced literal key exists in EN and AR", () => {
    const missingEn = [...literalKeys].filter((key) => !(key in en));
    const missingAr = [...literalKeys].filter((key) => !(key in ar));
    expect(missingEn).toEqual([]);
    expect(missingAr).toEqual([]);
  });

  it("EN and AR values are non-empty for every referenced key", () => {
    for (const key of literalKeys) {
      expect((en as Record<string, string>)[key]?.trim(), `EN ${key}`).toBeTruthy();
      expect((ar as Record<string, string>)[key]?.trim(), `AR ${key}`).toBeTruthy();
    }
  });

  it("dynamic key families are fully populated in both languages", () => {
    for (const family of DYNAMIC_FAMILIES) {
      for (const value of family.values) {
        const key = `${family.prefix}${value}`;
        expect(key in en, `EN ${key}`).toBe(true);
        expect(key in ar, `AR ${key}`).toBe(true);
      }
    }
  });

  it("support status keys resolve in both languages", () => {
    for (const status of SUPPORT_STATUSES) {
      const key = `status.ticket_${status}`;
      expect(key in en, `EN ${key}`).toBe(true);
      expect(key in ar, `AR ${key}`).toBe(true);
    }
  });

  it("dictionaries have identical key sets overall", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
});
