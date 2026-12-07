import { describe, expect, it } from "vitest";
import { currencySymbol } from "./currency-symbol";

describe("currencySymbol", () => {
  it("#24 uses the user's currency instead of a hardcoded rupee sign", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol("GBP")).toBe("£");
  });

  it("#24 defaults to the preferences currency (INR by default)", () => {
    expect(currencySymbol()).toBe("₹");
  });
});
