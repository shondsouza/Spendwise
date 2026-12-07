import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES } from "@/lib/preferences";
import { formatLedgerTotal, getCurrencySymbol } from "./ledger-format";

const inr = { ...DEFAULT_PREFERENCES };

describe("formatLedgerTotal", () => {
  it("#24: the compact Year total respects Hide amounts", () => {
    const text = formatLedgerTotal(123456, true, { ...inr, hideAmounts: true });
    expect(text).toContain("••••");
    expect(text).not.toMatch(/\d/);
  });

  it("#24: the compact Year total uses the chosen currency", () => {
    const text = formatLedgerTotal(1_200_000, true, { ...inr, currency: "USD" });
    expect(text).toContain("$");
    expect(text).not.toContain("₹");
    expect(text).toBe("$1.2M");
  });

  it("#24: non-compact totals keep the user's normal format", () => {
    expect(formatLedgerTotal(1500, false, { ...inr, currency: "USD" })).toBe("$1,500.00");
  });
});

describe("getCurrencySymbol", () => {
  it("#24: returns the symbol of the user's currency instead of a hardcoded ₹", () => {
    expect(getCurrencySymbol({ currency: "USD" })).toBe("$");
    expect(getCurrencySymbol({ currency: "EUR" })).toBe("€");
    expect(getCurrencySymbol({ currency: "INR" })).toBe("₹");
  });
});
