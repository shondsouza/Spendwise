"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/** A page rendered longer ago than this was served from the app's saved copy. */
const STALE_AFTER_MS = 15_000;

/**
 * The installed app opens dashboard screens instantly from the copy saved on
 * the last visit (see the service worker). When the page on screen is such a
 * copy, fetch the latest numbers straight away and say so while that runs.
 *
 * Mounted in the dashboard layout, so it runs once per app launch or reload,
 * not on every in-app navigation.
 */
export function RefreshOnLaunch({ renderedAt }: { renderedAt: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (Date.now() - renderedAt < STALE_AFTER_MS || !navigator.onLine) return;
    setStale(true);
    startTransition(() => router.refresh());
    // Only on mount: renderedAt changes after the refresh itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!stale || !isPending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[110] flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
    >
      <div className="glass-menu flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] shadow-sm">
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--apple-blue)]" aria-hidden />
        Updating…
      </div>
    </div>
  );
}
