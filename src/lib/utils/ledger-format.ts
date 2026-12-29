import { formatCurrency } from "@/lib/utils/currency";
import { currencySymbol } from "@/lib/money/currency-symbol";
import type { AppPreferences } from "@/lib/preferences";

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
  return currencySymbol(overrides?.currency);
}
