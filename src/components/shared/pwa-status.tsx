"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

/**
 * App-wide PWA signals:
 * - a small pill while the device is offline, so people know their changes
 *   won't save;
 * - a "new version" toast when a freshly deployed service worker takes over,
 *   so an open app picks up new code instead of failing on stale chunks.
 */
export function PWAStatus() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();

    const goOffline = () => setOffline(true);
    const goOnline = () => {
      setOffline(false);
      toast.success("Back online");
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    // A service worker taking control of a page that already had one means a
    // new version was deployed. The first install (no previous controller)
    // is not an update.
    const sw = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    const hadController = Boolean(sw?.controller);
    let notified = false;
    const onControllerChange = () => {
      if (!hadController || notified) return;
      notified = true;
      toast("A new version of SpendWise is ready", {
        duration: Infinity,
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
    };
    sw?.addEventListener("controllerchange", onControllerChange);

    // Register the service worker ourselves: next-pwa 5 only injects its
    // register script into the Pages Router bundle, which App Router pages
    // never load, so without this the worker was never installed. It is only
    // generated for production builds.
    if (sw && process.env.NODE_ENV === "production") {
      const register = () =>
        sw.register("/service-worker.js", { scope: "/" }).catch(() => undefined);
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    // Check for a new version whenever the installed app comes back to the
    // foreground: a home-screen app can stay open for days.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !sw) return;
      sw.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      sw?.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[110] flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
    >
      <div className="glass-menu flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] shadow-sm">
        <WifiOff className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden />
        You&apos;re offline · changes won&apos;t save
      </div>
    </div>
  );
}
