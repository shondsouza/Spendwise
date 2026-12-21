import { describe, expect, it } from "vitest";
import { formatAxisAmount, getCurrencySymbol } from "./currency-format";

describe("getCurrencySymbol", () => {
  it("#24: follows the currency preference instead of a hardcoded ₹", () => {
    expect(getCurrencySymbol({ currency: "USD" })).toBe("$");
    expect(getCurrencySymbol({ currency: "EUR" })).toBe("€");
    expect(getCurrencySymbol({ currency: "INR" })).toBe("₹");
  });
});

describe("formatAxisAmount", () => {
  it("#24: labels chart ticks in the user's currency", () => {
    expect(formatAxisAmount(1500, { currency: "USD", hideAmounts: false })).toBe("$1.5K");
    expect(formatAxisAmount(250, { currency: "USD", hideAmounts: false })).toBe("$250");
    expect(formatAxisAmount(2000, { currency: "INR", hideAmounts: false })).not.toContain("$");
  });

  it("#24: does not reveal amounts when Hide amounts is on", () => {
    const label = formatAxisAmount(1500, { currency: "USD", hideAmounts: true });
    expect(label).toBe("$");
    expect(label).not.toMatch(/\d/);
  });
});
