"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBrowserTimeZone, TIME_ZONE_COOKIE } from "@/lib/utils/local-date";

/**
 * Tells the server the browser's timezone (via a cookie) so "today" and
 * "this month" follow the user's calendar. If the server rendered with a
 * different timezone, the page is refreshed once with the right one.
 */
export function TimeZoneSync({ serverTimeZone }: { serverTimeZone: string }) {
  const router = useRouter();

  useEffect(() => {
    const timeZone = getBrowserTimeZone();
    if (timeZone === serverTimeZone) return;
    document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [router, serverTimeZone]);

  return null;
}
