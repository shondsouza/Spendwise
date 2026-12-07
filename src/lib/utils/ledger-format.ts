import { formatCurrency } from "@/lib/utils/currency";
import { getCurrencyOption, getPreferences, type AppPreferences } from "@/lib/preferences";

/**
 * Format a ledger period total. `compact` forces compact notation (used for the Year total, which
 * can be long); currency and Hide amounts always come from the user's preferences.
 */
export function formatLedgerTotal(
  amount: number,
  compact: boolean,
  overrides?: Partial<AppPreferences>
): string {
  return formatCurrency(amount, compact ? { ...overrides, compactNumbers: true } : overrides);
}

/** The narrow symbol of the user's currency (₹, $, €…), for labels such as "Amount (₹)". */
export function getCurrencySymbol(overrides?: Partial<AppPreferences>): string {
  const currency = getCurrencyOption({ ...getPreferences(), ...overrides }.currency);
  return (
    new Intl.NumberFormat(currency.locale, {
      style: "currency",
      currency: currency.code,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value ?? currency.code
  );
}
