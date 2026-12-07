import { getCurrencyOption, getPreferences } from "@/lib/preferences";

/** The narrow symbol of the user's currency (₹, $, €…), for input labels such as "Amount (₹)". */
export function currencySymbol(code: string = getPreferences().currency): string {
  const currency = getCurrencyOption(code);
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
