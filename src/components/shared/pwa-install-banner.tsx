"use client";

import React, { useState, useEffect } from "react";
import { X, Download, Monitor, Share, PlusSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHaptic } from "@/hooks/use-haptic";
import { isIOS, isStandaloneDisplay } from "@/lib/pwa";

type BeforeInstallPromptEvent = Event & {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
};

const DISMISS_KEY = "pwa-prompt-dismissed-at";
// Ask again after two weeks instead of never: people often dismiss it on
// their first visit, before they know whether they like the app.
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000;
// Let iOS users settle in before showing the manual instructions.
const IOS_PROMPT_DELAY_MS = 4000;

function wasRecentlyDismissed(): boolean {
  try {
    // Users who dismissed under the old "forever" flag get asked once more later.
    window.localStorage.removeItem("pwa-prompt-dismissed");
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_FOR_MS;
  } catch {
    return false;
  }
}

export function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [iosMode, setIosMode] = useState(false);
  const { haptic } = useHaptic();

  useEffect(() => {
    if (isStandaloneDisplay() || wasRecentlyDismissed()) return;

    const updateDeviceType = () => {
      const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
      setIsDesktop(!isTouchDevice && window.innerWidth >= 768);
    };

    updateDeviceType();
    window.addEventListener("resize", updateDeviceType);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    const handleInstalled = () => {
      setIsVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", handleInstalled);

    // iOS Safari never fires beforeinstallprompt: show the manual steps instead.
    let iosTimer: number | undefined;
    if (isIOS()) {
      iosTimer = window.setTimeout(() => {
        setIosMode(true);
        setIsVisible(true);
      }, IOS_PROMPT_DELAY_MS);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("resize", updateDeviceType);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const handleInstall = async () => {
    haptic("success");
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setIsVisible(false);
    }
    // A prompt event can only be used once.
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    haptic("light");
    setIsVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage unavailable: it just shows again next visit.
    }
  };

  if (!isVisible || (!deferredPrompt && !iosMode)) return null;

  return (
    <div
      // Phones: just above the bottom dock, within thumb reach and clear of
      // the toasts at the top. Desktop: top of the window.
      className="fixed inset-x-0 z-[100] px-3 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+24px)] sm:px-4 md:bottom-auto md:top-4 md:px-6"
      role="dialog"
      aria-label="Install SpendWise"
    >
      <div className="mx-auto flex max-w-2xl items-center gap-3 glass-menu rounded-[22px] p-3 md:items-start md:p-4">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--apple-blue)] text-white shadow-sm">
          {isDesktop ? <Monitor className="h-5 w-5" /> : <Download className="h-5 w-5" />}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-[var(--text-primary)]">
            {isDesktop ? "Install SpendWise on your desktop" : "Add SpendWise to your Home Screen"}
          </p>
          {iosMode ? (
            <p className="text-[12px] leading-snug text-[var(--text-secondary)]">
              Tap{" "}
              <Share className="inline h-3.5 w-3.5 -translate-y-px text-[var(--apple-blue)]" aria-label="Share" />{" "}
              then{" "}
              <span className="whitespace-nowrap font-medium text-[var(--text-primary)]">
                <PlusSquare className="inline h-3.5 w-3.5 -translate-y-px" aria-hidden /> Add to Home Screen
              </span>
            </p>
          ) : (
            <p className="text-[12px] text-[var(--text-secondary)]">
              {isDesktop
                ? "Pin it to your taskbar or Start menu for quicker access."
                : "Opens full screen, works offline and loads faster."}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!iosMode && (
            <Button
              size="sm"
              onClick={handleInstall}
              className="h-8 rounded-full bg-[var(--apple-blue)] px-4 text-[12px] font-semibold text-white hover:bg-[var(--apple-blue)] active:scale-95"
            >
              Install
            </Button>
          )}
          <button
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(120,120,128,0.08)] active:scale-95"
          >
            <X className="h-4 w-4 text-[var(--text-secondary)]" />
          </button>
        </div>
      </div>
    </div>
  );
}
