"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { format } from "date-fns";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  Check,
  Cloud,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Gauge,
  KeyRound,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ConfirmActionDialog,
  SegmentedControl,
  SettingSwitch,
  SettingsNav,
  SettingsRow,
  SettingsSection,
  type NavSection,
} from "@/components/settings/settings-ui";
import { createClient } from "@/lib/supabase/client";
import { PAYMENT_METHODS } from "@/lib/constants/config";
import {
  BUDGET_ALERT_PERCENTS,
  CURRENCIES,
  DATE_FORMATS,
  DEFAULT_PREFERENCES,
  getDatePattern,
  getPreferences,
  savePreferences,
  subscribePreferences,
  updatePreferences,
  type AppPreferences,
} from "@/lib/preferences";
import { formatCurrency } from "@/lib/utils/currency";
import {
  checkDatabaseSize,
  formatDatabaseSize,
  SUPABASE_FREE_TIER_BYTES,
  SUPABASE_STORAGE_WARNING_BYTES,
} from "@/lib/utils/db-health";
import {
  countRecords,
  downloadJsonBackup,
  downloadTransactionsCsv,
  fetchBackup,
} from "@/lib/data-export";
import { clearAllData, deleteAccount } from "@/app/actions/account.actions";
import { cn } from "@/lib/utils/cn";
import { clearPrivateCaches } from "@/lib/pwa";
import { useMediaQuery } from "@/hooks/use-media-query";

/** Matches Tailwind's `lg`: the sidebar + single-section layout. Below it, every section is one scrolling list. */
const WIDE_QUERY = "(min-width: 1024px)";

type SaveState = "idle" | "saving" | "saved" | "error";
type ThemeChoice = "light" | "dark" | "system";

const THEME_OPTIONS: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

const SECTIONS = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "budget-alerts", label: "Budget alerts", icon: Bell },
  { id: "behavior", label: "Behavior", icon: Gauge },
  { id: "data", label: "Your data", icon: Database },
  { id: "danger", label: "Danger zone", icon: AlertTriangle, danger: true },
] as const satisfies readonly NavSection[];

type SectionId = (typeof SECTIONS)[number]["id"];

function isSectionId(value: string): value is SectionId {
  return SECTIONS.some((section) => section.id === value);
}

const PROVIDER_LABELS: Record<string, string> = {
  google: "Google",
  email: "Email",
  github: "GitHub",
  apple: "Apple",
};

function getDisplayName(user: User | null) {
  return (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    ""
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  const content = {
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: "Saving…", tone: "text-[var(--text-secondary)]" },
    saved: { icon: <Check className="h-3.5 w-3.5" />, text: "All changes saved", tone: "text-[var(--apple-green)]" },
    error: { icon: <AlertTriangle className="h-3.5 w-3.5" />, text: "Couldn't sync — saved on this device", tone: "text-[var(--apple-orange)]" },
  }[state];
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold",
        "fixed bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+12px)] left-1/2 z-40 -translate-x-1/2 border border-[var(--lg-edge)] bg-[var(--bg-primary)] shadow-[0_8px_24px_rgba(0,0,0,0.14)]",
        "md:static md:translate-x-0 md:border-0 md:bg-[rgba(120,120,128,0.1)] md:shadow-none",
        content.tone
      )}
    >
      {content.icon}
      {content.text}
    </span>
  );
}

function SettingsSkeleton() {
  return (
    <div className="page-enter" aria-busy="true" aria-label="Loading settings">
      <PageHeader title="Settings" description="Your account, preferences, and data" />
      <div className="max-w-5xl lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10">
        <div className="hidden space-y-2 lg:block">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton h-8 !rounded-[10px]" />
          ))}
        </div>
        <div className="space-y-8">
          <div className="skeleton h-[104px] !rounded-[24px]" />
          {[3, 3, 4].map((rows, i) => (
            <div key={i}>
              <div className="skeleton mb-3 h-8 w-40 !rounded-[10px]" />
              <div className="settings-group divide-y divide-[var(--separator)]">
                {Array.from({ length: rows }).map((_, row) => (
                  <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-3.5 w-1/3 !rounded" />
                      <div className="skeleton h-3 w-1/2 !rounded" />
                    </div>
                    <div className="skeleton h-[31px] w-[51px] !rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const prefs = useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [databaseSize, setDatabaseSize] = useState<number | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const pendingSaves = useRef(0);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());

  const [exporting, setExporting] = useState<"csv" | "json" | null>(null);
  const [signingOut, setSigningOut] = useState<"local" | "global" | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("account");
  const panelRef = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery(WIDE_QUERY);
  /** While a tapped jump is scrolling, scroll-spy must not overwrite the chosen chip. */
  const spyLockUntil = useRef(0);
  const show = (id: SectionId) => !isWide || activeSection === id;

  // Open the section named in the URL hash, e.g. /dashboard/settings#appearance
  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    if (isSectionId(fromHash)) setActiveSection(fromHash);
  }, []);

  const scrollToSection = (id: SectionId, smooth: boolean) => {
    // "Account" starts with the profile card above its section header.
    const target = id === "account" ? panelRef.current : document.getElementById(id);
    spyLockUntil.current = Date.now() + 900;
    target?.scrollIntoView({ block: "start", behavior: smooth && !prefs.reduceMotion ? "smooth" : "auto" });
  };

  const selectSection = (id: SectionId) => {
    setActiveSection(id);
    window.history.replaceState(null, "", `#${id}`);
    if (!isWide) {
      scrollToSection(id, true);
      return;
    }
    const top = panelRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) panelRef.current?.scrollIntoView({ block: "start" });
  };

  // Phones: jump to the section named in the URL once the page has rendered.
  useEffect(() => {
    if (loading || isWide) return;
    const fromHash = window.location.hash.slice(1);
    if (isSectionId(fromHash) && fromHash !== "account") scrollToSection(fromHash, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on first render of the loaded page
  }, [loading]);

  // Phones: highlight the chip of the section being read.
  useEffect(() => {
    if (loading || isWide) return;
    const elements = SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => element !== null
    );
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < spyLockUntil.current) return;
        const first = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (first && isSectionId(first.target.id)) setActiveSection(first.target.id);
      },
      { rootMargin: "-120px 0px -55% 0px" }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [loading, isWide]);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setUser(data.user);
      setName(getDisplayName(data.user));
      setLoading(false);
    });

    checkDatabaseSize(supabase).then((size) => {
      if (!cancelled) setDatabaseSize(size);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  /** Applies a preference instantly, then syncs to the account in order so a slow request can't overwrite a newer one. */
  const updatePref = (partial: Partial<AppPreferences>) => {
    updatePreferences(partial);
    pendingSaves.current += 1;
    setSaveState("saving");
    syncQueue.current = syncQueue.current
      .then(() => savePreferences({}))
      .then(
        () => {
          pendingSaves.current -= 1;
          if (pendingSaves.current === 0) setSaveState("saved");
        },
        (err: unknown) => {
          pendingSaves.current -= 1;
          setSaveState("error");
          toast.error(err instanceof Error ? err.message : "Couldn't sync your settings");
        }
      );
  };

  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = window.setTimeout(() => setSaveState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [saveState]);

  const savedName = getDisplayName(user);
  const trimmedName = name.trim();
  const nameDirty = trimmedName !== savedName && trimmedName.length > 0;

  const handleSaveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nameDirty) return;
    setSavingName(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: trimmedName, name: trimmedName },
      });
      if (error) throw error;
      if (data.user) setUser(data.user);
      setName(trimmedName);
      toast.success("Name updated");
      router.refresh(); // The sidebar reads the name on the server.
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update your name");
    } finally {
      setSavingName(false);
    }
  };

  const handleExport = async (kind: "csv" | "json") => {
    setExporting(kind);
    try {
      const backup = await fetchBackup();
      if (kind === "csv") {
        const rows = downloadTransactionsCsv(backup);
        if (rows === 0) toast.info("No transactions to export yet");
        else toast.success(`Exported ${rows} transaction${rows === 1 ? "" : "s"}`);
      } else {
        if (countRecords(backup) === 0) {
          toast.info("Nothing to back up yet");
          return;
        }
        downloadJsonBackup(backup);
        toast.success("Backup downloaded");
      }
    } catch (err) {
      console.error("Export failed:", err);
      toast.error("Export failed. Please try again.");
    } finally {
      setExporting(null);
    }
  };

  const handleReplayTour = () => {
    window.localStorage.removeItem("spendwise-guide-shown");
    window.dispatchEvent(new Event("spendwise-replay-tour"));
  };

  const handleSignOut = async (scope: "local" | "global") => {
    setSigningOut(scope);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope });
      if (error) throw error;
      await clearPrivateCaches();
      window.location.replace("/");
    } catch {
      toast.error("Couldn't sign out. Please try again.");
      setSigningOut(null);
    }
  };

  const handleClearData = async () => {
    setClearing(true);
    try {
              const { error } = await clearAllData();
        if (error) throw new Error(error);
      
      toast.success("All data cleared");
      setClearOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't clear your data");
    } finally {
      setClearing(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const { error } = await deleteAccount();
      if (error) throw new Error(error);
      toast.success("Your account has been deleted");
      await clearPrivateCaches();
      router.replace("/auth/login");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete your account");
      setDeleting(false);
    }
  };

  if (loading) return <SettingsSkeleton />;

  const displayName = savedName || ("SpendWise member");
  const avatarUrl: string | undefined = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const provider = user?.app_metadata?.provider as string | undefined;
  const providerLabel = provider ? PROVIDER_LABELS[provider] ?? provider : "Email";
  const memberSince = user?.created_at ? format(new Date(user.created_at), "MMM yyyy") : null;
  const lastSignIn = user?.last_sign_in_at ? format(new Date(user.last_sign_in_at), "d MMM yyyy, h:mm a") : null;
  const isStorageNearLimit = databaseSize !== null && databaseSize > SUPABASE_STORAGE_WARNING_BYTES;
  const storagePercent = databaseSize !== null ? Math.min((databaseSize / SUPABASE_FREE_TIER_BYTES) * 100, 100) : 0;
  const currencyOption = CURRENCIES.find((item) => item.code === prefs.currency) ?? CURRENCIES[0];
  const paymentLabel = PAYMENT_METHODS.find((item) => item.value === prefs.paymentMethod)?.label ?? prefs.paymentMethod;
  const currentTheme = (theme as ThemeChoice | undefined) ?? "system";

  return (
    <div className="page-enter">
      <PageHeader
        title="Settings"
        description="Your account, preferences, and data"
        action={<SaveIndicator state={saveState} />}
      />

      <div className="max-w-5xl lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block">
          <SettingsNav sections={SECTIONS} active={activeSection} onSelect={selectSection} />
        </aside>

        <div className="min-w-0">
          <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-[var(--separator)] bg-[color-mix(in_srgb,var(--bg-primary)_86%,transparent)] px-4 py-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:hidden">
            <SettingsNav sections={SECTIONS} active={activeSection} onSelect={selectSection} orientation="horizontal" />
          </div>

          <div
            ref={panelRef}
            key={isWide ? activeSection : "all"}
            id="settings-panel"
            role={isWide ? "tabpanel" : undefined}
            aria-labelledby={isWide ? `settings-tab-${activeSection}` : undefined}
            className="page-enter scroll-mt-[72px] space-y-9 pb-24 md:pb-6 lg:scroll-mt-20 lg:space-y-8"
          >
            {show("account") && (
              <>
            {/* Profile summary */}
            <div className="settings-hero relative overflow-hidden rounded-[24px] border p-4 sm:p-5">
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[rgba(0,122,255,0.13)] blur-3xl" />
              <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  {avatarUrl && !avatarFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote avatar from the auth provider
                    <img
                      src={avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-16 w-16 flex-none rounded-[20px] object-cover shadow-[0_8px_20px_rgba(0,0,0,0.12)]"
                    />
                  ) : (
                    <div
                      className="flex h-16 w-16 flex-none items-center justify-center rounded-[20px] text-[25px] font-extrabold text-white shadow-[0_10px_22px_rgba(0,122,255,0.25)]"
                      style={{ background: "var(--gradient-blue)" }}
                      aria-hidden="true"
                    >
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[20px] font-extrabold tracking-[-0.5px] text-[var(--text-primary)]">
                        {displayName}
                      </p>
                      {user?.email_confirmed_at && (
                        <BadgeCheck className="h-4 w-4 flex-none text-[var(--apple-blue)]" aria-label="Verified account" />
                      )}
                    </div>
                    <p className="truncate text-[13px] text-[var(--text-secondary)]">
                      {user?.email}
                    </p>
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-tertiary)]">
                      {<Cloud className="h-3.5 w-3.5" />}
                      {`Settings sync to your account${memberSince ? ` · Member since ${memberSince}` : ""}`}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-2.5 sm:min-w-[220px]">
                  <div className="rounded-2xl border border-[rgba(0,122,255,0.12)] bg-[rgba(0,122,255,0.06)] px-3 py-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-[0.45px] text-[var(--apple-blue)]">Currency</dt>
                    <dd className="mt-0.5 text-[15px] font-bold text-[var(--text-primary)]">{currencyOption.code}</dd>
                  </div>
                  <div className="rounded-2xl border border-[rgba(52,199,89,0.12)] bg-[rgba(52,199,89,0.06)] px-3 py-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-[0.45px] text-[var(--apple-green)]">Default pay</dt>
                    <dd className="mt-0.5 truncate text-[15px] font-bold text-[var(--text-primary)]">{prefs.paymentMethod}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Account */}
            <SettingsSection
              id="account"
              icon={UserRound}
              tone="var(--apple-blue)"
              title="Account"
              description={"Your profile and sign-in"}
            >
              {(
                <>
                  <form onSubmit={handleSaveName}>
                    <SettingsRow title="Display name" htmlFor="display-name" description="Shown in the sidebar and greetings" stackOnMobile>
                      <Input
                        id="display-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your name"
                        maxLength={60}
                        autoComplete="name"
                        className="min-h-11 py-2 sm:min-h-10 sm:w-[220px]"
                      />
                      <Button type="submit" size="sm" disabled={!nameDirty || savingName} className="min-h-11 flex-none px-5 sm:min-h-9">
                        {savingName ? "Saving…" : "Save"}
                      </Button>
                    </SettingsRow>
                  </form>
                  <SettingsRow
                    title="Email"
                    description={user?.email_confirmed_at ? "Verified" : "Not verified yet"}
                  >
                    <span className="max-w-[180px] truncate text-[14px] text-[var(--text-secondary)] sm:max-w-[260px]">{user?.email}</span>
                  </SettingsRow>
                  <SettingsRow
                    icon={KeyRound}
                    title={provider === "email" ? "Signed in with an email code" : `Signed in with ${providerLabel}`}
                    description={lastSignIn ? `Last sign-in ${lastSignIn}` : undefined}
                  />
                  <SettingsRow title="Sign out" description="Sign out here, or on every device where you're signed in" stackOnMobile>
                    <Button variant="outline" size="sm" onClick={() => handleSignOut("local")} disabled={signingOut !== null} className="min-h-11 flex-1 sm:min-h-9 sm:flex-none">
                      <LogOut className="mr-1.5 h-4 w-4" />
                      {signingOut === "local" ? "Signing out…" : "Sign out"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleSignOut("global")} disabled={signingOut !== null} className="min-h-11 flex-1 sm:min-h-9 sm:flex-none">
                      {signingOut === "global" ? "Signing out…" : "Sign out everywhere"}
                    </Button>
                  </SettingsRow>
                </>
              )}
            </SettingsSection>
              </>
            )}
            {show("general") && (
              <>
            {/* General */}
            <SettingsSection
              id="general"
              icon={SlidersHorizontal}
              tone="var(--apple-purple)"
              title="General"
              description="Defaults used when you add and view transactions"
            >
              <SettingsRow title="Currency" htmlFor="currency" description="Used for every amount in the app" stackOnMobile>
                <Select value={prefs.currency} onValueChange={(value) => updatePref({ currency: value as AppPreferences["currency"] })}>
                  <SelectTrigger id="currency" className="min-h-11 py-2 sm:min-h-10 sm:w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingsRow>
              <SettingsRow title="Default payment method" htmlFor="payment-method" description="Pre-selected when you add an expense" stackOnMobile>
                <Select value={prefs.paymentMethod} onValueChange={(value) => updatePref({ paymentMethod: value })}>
                  <SelectTrigger id="payment-method" className="min-h-11 py-2 sm:min-h-10 sm:w-[220px]">
                    <SelectValue>{paymentLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingsRow>
              <SettingsRow title="Date format" htmlFor="date-format" description="How dates appear in lists and exports" stackOnMobile>
                <Select value={prefs.dateFormat} onValueChange={(value) => updatePref({ dateFormat: value as AppPreferences["dateFormat"] })}>
                  <SelectTrigger id="date-format" className="min-h-11 py-2 sm:min-h-10 sm:w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATE_FORMATS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {format(new Date(), item.pattern)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SettingsRow>
            </SettingsSection>
              </>
            )}
            {show("appearance") && (
              <>
            {/* Appearance */}
            <SettingsSection
              id="appearance"
              icon={Palette}
              tone="var(--apple-indigo)"
              title="Appearance"
              description="Theme and how amounts are shown"
            >
              <SettingsRow title="Theme" description="Auto follows your device setting" stackOnMobile>
                <SegmentedControl label="Theme" value={currentTheme} options={THEME_OPTIONS} onChange={setTheme} />
              </SettingsRow>
              <SettingsRow title="Hide amounts" description="Mask balances when someone's looking over your shoulder">
                <SettingSwitch label="Hide amounts" checked={prefs.hideAmounts} onCheckedChange={(checked) => updatePref({ hideAmounts: checked })} />
              </SettingsRow>
              <SettingsRow title="Show decimals" description="Keep paise and cents visible">
                <SettingSwitch label="Show decimals" checked={prefs.showDecimals} onCheckedChange={(checked) => updatePref({ showDecimals: checked })} />
              </SettingsRow>
              <SettingsRow title="Compact numbers" description="Shorten large amounts, like ₹1.3L">
                <SettingSwitch label="Compact numbers" checked={prefs.compactNumbers} onCheckedChange={(checked) => updatePref({ compactNumbers: checked })} />
              </SettingsRow>
              <SettingsRow title="Reduce motion" description="Turn off page and card animations">
                <SettingSwitch label="Reduce motion" checked={prefs.reduceMotion} onCheckedChange={(checked) => updatePref({ reduceMotion: checked })} />
              </SettingsRow>
              <div className="flex items-center justify-between gap-4 bg-[rgba(120,120,128,0.05)] px-4 py-3.5 sm:px-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--text-tertiary)]">Preview</p>
                <div className="min-w-0 text-right" aria-live="polite">
                  <p className="truncate font-mono text-[18px] font-bold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(125430.5, prefs)}
                  </p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{format(new Date(), getDatePattern(prefs.dateFormat))}</p>
                </div>
              </div>
            </SettingsSection>
              </>
            )}
            {show("budget-alerts") && (
              <>
            {/* Budget alerts */}
            <SettingsSection
              id="budget-alerts"
              icon={Bell}
              tone="var(--apple-red)"
              title="Budget alerts"
              description="Highlight a category as it nears its limit"
            >
              <SettingsRow title="Warn before overspending" description="Budgets turn amber once spending crosses your threshold">
                <SettingSwitch label="Warn before overspending" checked={prefs.budgetAlerts} onCheckedChange={(checked) => updatePref({ budgetAlerts: checked })} />
              </SettingsRow>
              <SettingsRow
                title="Alert threshold"
                description={prefs.budgetAlerts ? `Warn at ${prefs.budgetAlertPercent}% of each budget` : "Turn on warnings to choose a threshold"}
                stackOnMobile
              >
                <SegmentedControl
                  label="Alert threshold"
                  value={String(prefs.budgetAlertPercent)}
                  options={BUDGET_ALERT_PERCENTS.map((percent) => ({ value: String(percent), label: `${percent}%` }))}
                  onChange={(value) => updatePref({ budgetAlertPercent: Number(value) })}
                  disabled={!prefs.budgetAlerts}
                />
              </SettingsRow>
            </SettingsSection>
              </>
            )}
            {show("behavior") && (
              <>
            {/* Behavior */}
            <SettingsSection
              id="behavior"
              icon={Gauge}
              tone="var(--apple-green)"
              title="Behavior"
              description="Feedback and safety checks"
            >
              <SettingsRow title="Ask before deleting" description="Confirm before removing a transaction, budget, or loan">
                <SettingSwitch label="Ask before deleting" checked={prefs.confirmBeforeDelete} onCheckedChange={(checked) => updatePref({ confirmBeforeDelete: checked })} />
              </SettingsRow>
              <SettingsRow title="Haptic feedback" description="Vibrate on taps, on phones that support it">
                <SettingSwitch label="Haptic feedback" checked={prefs.haptics} onCheckedChange={(checked) => updatePref({ haptics: checked })} />
              </SettingsRow>
              <SettingsRow title="Welcome tour" description="A quick walk-through of SpendWise's main screens">
                <Button variant="outline" size="sm" onClick={handleReplayTour}>
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Replay
                </Button>
              </SettingsRow>
            </SettingsSection>
              </>
            )}
            {show("data") && (
              <>
            {/* Data */}
            <SettingsSection
              id="data"
              icon={Database}
              tone="var(--apple-teal)"
              title="Your data"
              description={"Download a copy any time"}
            >
              {databaseSize !== null && (
                <div className="space-y-2.5 px-4 py-3.5 sm:px-5">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-[15px] font-medium text-[var(--text-primary)]">Storage used</p>
                    <p className="font-mono text-[13px] font-semibold tabular-nums text-[var(--text-secondary)]">
                      {formatDatabaseSize(databaseSize)} of {formatDatabaseSize(SUPABASE_FREE_TIER_BYTES)}
                    </p>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-[rgba(120,120,128,0.14)]"
                    role="progressbar"
                    aria-label="Storage used"
                    aria-valuenow={Math.round(storagePercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={cn("h-full rounded-full transition-all duration-500", isStorageNearLimit ? "bg-[var(--apple-orange)]" : "bg-[var(--apple-green)]")}
                      style={{ width: `${Math.max(storagePercent, 1)}%` }}
                    />
                  </div>
                  {isStorageNearLimit && (
                    <p className="flex items-start gap-1.5 text-[12.5px] leading-snug text-[var(--apple-orange)]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" />
                      Nearly full. Export a backup and remove old records to stay within the free tier.
                    </p>
                  )}
                </div>
              )}
              <SettingsRow icon={FileSpreadsheet} title="Export transactions" description="Expenses and income as a CSV spreadsheet" stackOnMobile>
                <Button variant="outline" size="sm" onClick={() => handleExport("csv")} disabled={exporting !== null} className="min-h-11 w-full sm:min-h-9 sm:w-auto">
                  <Download className="mr-1.5 h-4 w-4" />
                  {exporting === "csv" ? "Exporting…" : "Download CSV"}
                </Button>
              </SettingsRow>
              <SettingsRow icon={FileJson} title="Full backup" description="Everything — transactions, budgets, categories, loans, and lending — as JSON" stackOnMobile>
                <Button variant="outline" size="sm" onClick={() => handleExport("json")} disabled={exporting !== null} className="min-h-11 w-full sm:min-h-9 sm:w-auto">
                  <Download className="mr-1.5 h-4 w-4" />
                  {exporting === "json" ? "Preparing…" : "Download JSON"}
                </Button>
              </SettingsRow>
            </SettingsSection>
              </>
            )}
            {show("danger") && (
              <>
            {/* Danger zone */}
            <SettingsSection
              id="danger"
              icon={AlertTriangle}
              tone="var(--apple-red)"
              title="Danger zone"
              description="These can't be undone"
              danger
            >
              <SettingsRow title="Clear all data" description={"Erase all your records but keep your account"} stackOnMobile>
                <Button variant="destructive" size="sm" onClick={() => setClearOpen(true)} className="min-h-11 w-full sm:min-h-9 sm:w-auto">
                  Clear data
                </Button>
              </SettingsRow>
              <SettingsRow title="Delete account" description="Permanently remove your account and everything in it" stackOnMobile>
                <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)} className="min-h-11 w-full sm:min-h-9 sm:w-auto">
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Delete account
                </Button>
              </SettingsRow>
            </SettingsSection>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear all data?"
        description={
          <>
            <p>This permanently deletes all of your:</p>
            <p className="mt-1 text-[var(--text-primary)]">
              expenses, income, budgets, categories, loans and loan payments, and money lent or borrowed.
            </p>
            <p className="mt-2">Your account and settings stay.</p>
          </>
        }
        confirmLabel="Clear all data"
        busyLabel="Clearing…"
        busy={clearing}
        onConfirm={handleClearData}
      >
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() => handleExport("json")}
          disabled={exporting !== null || clearing}
        >
          <Download className="mr-1.5 h-4 w-4" />
          {exporting === "json" ? "Preparing backup…" : "Download a backup first"}
        </Button>
      </ConfirmActionDialog>

      <ConfirmActionDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete your account?"
        description={
          <p>
            Your account <span className="font-semibold text-[var(--text-primary)]">{user?.email}</span> and all of
            its data will be permanently deleted. You won&apos;t be able to recover it.
          </p>
        }
        confirmLabel="Delete account"
        busyLabel="Deleting…"
        busy={deleting}
        confirmPhrase="DELETE"
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}
