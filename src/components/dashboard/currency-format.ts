import { getCurrencyOption, getPreferences, type AppPreferences } from "@/lib/preferences";

/** The symbol of the user's currency (e.g. "$" for USD), for input labels. */
export function getCurrencySymbol(overrides?: Partial<AppPreferences>): string {
  const prefs = { ...getPreferences(), ...overrides };
  const currency = getCurrencyOption(prefs.currency);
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

/**
 * Short chart-axis label in the user's currency ("$1.5K", "₹2L"), or only
 * the symbol when amounts are hidden, so the axis does not reveal them.
 */
export function formatAxisAmount(value: number, overrides?: Partial<AppPreferences>): string {
  const prefs = { ...getPreferences(), ...overrides };
  if (prefs.hideAmounts) return getCurrencySymbol(prefs);
  const currency = getCurrencyOption(prefs.currency);
  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    currencyDisplay: "narrowSymbol",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
