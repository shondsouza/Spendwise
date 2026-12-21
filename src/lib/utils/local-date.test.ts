import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIME_ZONE,
  addDaysToDate,
  getLocalMonthBounds,
  getLocalToday,
  resolveTimeZone,
} from "./local-date";

describe("getLocalToday", () => {
  it("#17: is the IST calendar day just after local midnight, not the UTC day", () => {
    // 1 March 00:30 IST is still 28 Feb 19:00 UTC.
    const now = new Date("2026-02-28T19:00:00Z");
    expect(getLocalToday(now, "Asia/Kolkata")).toBe("2026-03-01");
    expect(getLocalToday(now, "UTC")).toBe("2026-02-28");
  });

  it("#17: is the previous day for a user west of UTC in the evening", () => {
    // 1 March 02:00 UTC is still 28 Feb 21:00 in New York.
    const now = new Date("2026-03-01T02:00:00Z");
    expect(getLocalToday(now, "America/New_York")).toBe("2026-02-28");
  });
});

describe("getLocalMonthBounds", () => {
  it("#17: uses the local month on the 1st just after midnight IST", () => {
    const bounds = getLocalMonthBounds(new Date("2026-02-28T19:00:00Z"), "Asia/Kolkata");
    expect(bounds).toMatchObject({
      today: "2026-03-01",
      dayOfMonth: 1,
      daysInMonth: 31,
      monthStart: "2026-03-01",
      monthEnd: "2026-03-31",
      prevMonthStart: "2026-02-01",
      prevMonthEnd: "2026-02-28",
      prevMonthToDateEnd: "2026-02-01",
    });
  });

  it("#17: crosses the year boundary in January", () => {
    const bounds = getLocalMonthBounds(new Date("2027-01-10T12:00:00Z"), "Asia/Kolkata");
    expect(bounds.prevMonthStart).toBe("2026-12-01");
    expect(bounds.prevMonthToDateEnd).toBe("2026-12-10");
  });

  it("#26: clamps last month's to-date end to the shorter month", () => {
    const bounds = getLocalMonthBounds(new Date("2026-03-31T12:00:00Z"), "Asia/Kolkata");
    expect(bounds.prevMonthToDateEnd).toBe("2026-02-28");
    const leap = getLocalMonthBounds(new Date("2028-03-30T12:00:00Z"), "Asia/Kolkata");
    expect(leap.prevMonthToDateEnd).toBe("2028-02-29");
  });
});

describe("addDaysToDate", () => {
  it("#17: works out yesterday across a month boundary", () => {
    expect(addDaysToDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysToDate("2026-01-01", -1)).toBe("2025-12-31");
  });
});

describe("resolveTimeZone", () => {
  it("#17: falls back to Asia/Kolkata for a missing or invalid cookie", () => {
    expect(resolveTimeZone(undefined)).toBe(DEFAULT_TIME_ZONE);
    expect(resolveTimeZone("Not/AZone")).toBe(DEFAULT_TIME_ZONE);
    expect(resolveTimeZone("America/New_York")).toBe("America/New_York");
  });
});
