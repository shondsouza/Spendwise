import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants/config";

/** Category configs store colour names ("blue"); map them to Apple system hex values. */
const NAMED_COLORS: Record<string, string> = {
  blue: "#007aff",
  cyan: "#32ade6",
  gray: "#8e8e93",
  green: "#34c759",
  indigo: "#5856d6",
  orange: "#ff9500",
  pink: "#ff2d55",
  purple: "#af52de",
  red: "#ff3b30",
  rose: "#ff6482",
  yellow: "#ffcc00",
  teal: "#30b0c7",
};

/** Returns a 6-digit hex colour, so callers can append an alpha suffix (e.g. `${hex}1f`). */
export function toHexColor(color: string | undefined, fallback = "#8e8e93"): string {
  if (!color) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return NAMED_COLORS[color.toLowerCase()] ?? fallback;
}

export function getCategoryMeta(category: string, type: "expense" | "income") {
  const list = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const found = list.find((item) => item.value === category || item.label === category);
  const label =
    found?.label ?? (category ? category.charAt(0).toUpperCase() + category.slice(1) : "Other");
  return {
    label,
    emoji: found?.emoji ?? (type === "expense" ? "💳" : "💰"),
    color: toHexColor(found?.color, type === "expense" ? "#ff3b30" : "#34c759"),
  };
}
