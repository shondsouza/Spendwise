/**
 * Calendar dates in the user's timezone, independent of the machine's TZ.
 *
 * The server (Vercel) runs in UTC, so `new Date()` + date-fns gives the UTC
 * day and month there. These helpers take an explicit IANA timezone and work
 * on "yyyy-MM-dd" strings, which is how dates are stored in the database.
 */

/** Cookie the client sets with its IANA timezone (read on the server). */
export const TIME_ZONE_COOKIE = "spendwise_tz";

/** Used when the client has not told us its timezone yet (main market: India). */
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export function isValidTimeZone(value: string | undefined | null): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(value: string | undefined | null): string {
  return isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE;
}

const pad = (value: number) => String(value).padStart(2, "0");

function toDateString(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Days in a 1-based month, using UTC so the machine's TZ cannot interfere. */
function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The calendar date ("yyyy-MM-dd") of `now` in `timeZone`. */
export function getLocalToday(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return toDateString(get("year"), get("month"), get("day"));
}

/** Adds (or subtracts) whole days to a "yyyy-MM-dd" date. */
export function addDaysToDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return toDateString(result.getUTCFullYear(), result.getUTCMonth() + 1, result.getUTCDate());
}

export interface LocalMonthBounds {
  /** Today, "yyyy-MM-dd". */
  today: string;
  /** Day of the month today (1-31): the number of days elapsed, today included. */
  dayOfMonth: number;
  daysInMonth: number;
  monthStart: string;
  monthEnd: string;
  prevMonthStart: string;
  prevMonthEnd: string;
  /**
   * The same day-of-month last month (clamped to its length), so this month
   * to date can be compared with an equally long stretch of last month.
   */
  prevMonthToDateEnd: string;
}

/** This month's and last month's boundaries for `now` in `timeZone`. */
export function getLocalMonthBounds(now: Date, timeZone: string): LocalMonthBounds {
  const today = getLocalToday(now, timeZone);
  const [year, month, day] = today.split("-").map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const currentLength = daysInMonth(year, month);
  const prevLength = daysInMonth(prevYear, prevMonth);

  return {
    today,
    dayOfMonth: day,
    daysInMonth: currentLength,
    monthStart: toDateString(year, month, 1),
    monthEnd: toDateString(year, month, currentLength),
    prevMonthStart: toDateString(prevYear, prevMonth, 1),
    prevMonthEnd: toDateString(prevYear, prevMonth, prevLength),
    prevMonthToDateEnd: toDateString(prevYear, prevMonth, Math.min(day, prevLength)),
  };
}

/** The browser's timezone (client only), falling back to the default. */
export function getBrowserTimeZone(): string {
  return resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}
