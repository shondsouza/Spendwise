"use client";

import React from "react";
import Image from "next/image";
import { BarChart3, Moon, PiggyBank, Sparkles, Sun, Wallet } from "lucide-react";
import { useTheme } from "next-themes";
import { AuthModeProvider, useAuthMode, type AuthMode } from "./auth-mode";
import { playHoverOffSound, playHoverSound, playToggleSound } from "@/lib/toggle-sound";

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?w=1400&q=80&auto=format&fit=crop`;

/** One growth-themed photo and caption per screen. */
const SCENES: Record<AuthMode, { image: string; position: string; title: React.ReactNode; body: string }> = {
  signin: {
    image: unsplash("photo-1554224155-6726b3ff858f"),
    position: "object-[45%_50%]",
    title: (
      <>
        Stay on top of
        <br />
        every rupee you spend.
      </>
    ),
    body: "Pick up where you left off. Your expenses, budgets and spending insights are right where you left them.",
  },
  signup: {
    image: unsplash("photo-1530836369250-ef72a3f5cda8"),
    position: "object-center",
    title: (
      <>
        Every big saving
        <br />
        starts with a small seed.
      </>
    ),
    body: "Create your account in a minute. Track every expense, set budgets that keep you honest, and see your progress grow.",
  },
};

const MODES = Object.keys(SCENES) as AuthMode[];

const chips = [
  { icon: Wallet, label: "Expenses" },
  { icon: PiggyBank, label: "Budgets" },
  { icon: BarChart3, label: "Insights" },
];

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // The real theme is only known on the client, so render neutral until mounted.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="lg-btn-glass relative inline-grid grid-cols-2 rounded-full p-[3px]"
    >
      {/* Sliding thumb, like an iOS segmented control */}
      <span
        aria-hidden
        className={`absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.18),0_0_0_0.5px_rgba(0,0,0,0.04)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] dark:bg-white/25 ${
          isDark ? "translate-x-full" : "translate-x-0"
        } ${mounted ? "opacity-100" : "opacity-0"}`}
      />
      {(
        [
          ["light", "Light", Sun],
          ["dark", "Dark", Moon],
        ] as const
      ).map(([value, label, Icon]) => {
        const active = mounted && (value === "dark") === isDark;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${label} theme`}
            onClick={() => {
              if (!active) playToggleSound(value === "dark");
              setTheme(value);
            }}
            className={`relative z-10 flex h-8 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] ${
              active ? "text-[#1d1d1f] dark:text-white" : "text-[var(--text-secondary)]"
            }`}
          >
            <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

const INTERACTIVE = "button, a, [role='radio']";

/** The enabled button/link under the pointer, if the pointer just crossed its edge. */
function crossedControl(event: React.MouseEvent<HTMLElement>, to: EventTarget | null) {
  const control = (event.target as HTMLElement).closest(INTERACTIVE);
  if (!control || (control as HTMLButtonElement).disabled) return null;
  return to instanceof Node && control.contains(to) ? null : control;
}

function AuthShell({ children }: { children: React.ReactNode }) {
  const { mode } = useAuthMode();
  const scene = SCENES[mode];

  return (
    <div
      onMouseOver={(event) => {
        if (crossedControl(event, event.relatedTarget)) playHoverSound();
      }}
      onMouseOut={(event) => {
        if (crossedControl(event, event.relatedTarget)) playHoverOffSound();
      }}
      className="relative isolate flex min-h-screen min-h-dvh items-center justify-center overflow-hidden bg-[#e9e4f7] px-4 py-8 dark:bg-[#05070f] sm:px-8">
      {/* Smooth colour behind the glass: the same wallpaper, enlarged and softened */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {MODES.map((key) => (
          <Image
            key={key}
            src={SCENES[key].image}
            alt=""
            fill
            priority={key === "signin"}
            sizes="100vw"
            className={`scale-125 object-cover object-center blur-[70px] saturate-125 transition-opacity duration-700 ${
              key === mode ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-br from-[#6fa8ff]/55 via-[#b79cff]/40 to-[#ffb48a]/45 dark:from-[#1b3a8a]/70 dark:via-[#3b1f6e]/60 dark:to-[#6e2a3a]/55" />
        <div className="absolute inset-0 bg-white/10 dark:bg-black/40" />
      </div>

      <div className="lg-card grid w-full max-w-[1040px] overflow-hidden rounded-[36px] p-2.5 md:min-h-[620px] md:grid-cols-[1.05fr_1fr]">
        {/* Left: photo with frosted caption (hidden on small screens) */}
        <aside className="relative hidden overflow-hidden rounded-[28px] md:order-1 md:block">
          {MODES.map((key) => (
            <Image
              key={key}
              src={SCENES[key].image}
              alt=""
              fill
              priority={key === "signin"}
              sizes="(min-width: 768px) 540px, 0px"
              className={`object-cover transition-opacity duration-700 ${SCENES[key].position} ${
                key === mode ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/5 to-transparent" />

          <div className="absolute inset-x-6 bottom-6 rounded-3xl border border-white/30 bg-white/15 p-7 text-white shadow-[0_20px_50px_rgba(0,0,0,0.2),inset_0_1.5px_0_rgba(255,255,255,0.45)] backdrop-blur-2xl backdrop-saturate-150 lg:inset-x-8 lg:bottom-8 lg:p-8">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-white/15">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <h2 className="mt-5 text-[26px] font-semibold leading-tight tracking-tight !text-white [text-shadow:0_1px_12px_rgba(0,0,0,0.15)]">
              {scene.title}
            </h2>
            <p className="mt-3 max-w-[340px] text-[13px] leading-relaxed text-white/90">{scene.body}</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {chips.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-3 py-1.5 text-[12px] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Right: form column */}
        <section className="flex flex-col px-6 py-7 sm:px-12 sm:py-9 md:order-2">
          <header className="flex items-center gap-2.5">
            <Image
              src="/logo/login-logo.png"
              alt=""
              width={30}
              height={30}
              className="rounded-lg"
              priority
            />
            <span className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
              Spend<span className="text-[var(--apple-blue)]">Wise</span>
            </span>
          </header>

          <main className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-[340px]">{children}</div>
          </main>

          <footer className="text-center text-[12px] font-medium text-[#1d1d1f]/60 dark:text-white/60">
            © {new Date().getFullYear()} SpendWise. Your data stays private.
          </footer>
        </section>
      </div>

      <div className="absolute bottom-5 right-5 z-10 sm:bottom-6 sm:right-6">
        <ThemeToggle />
      </div>
    </div>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthModeProvider>
      <AuthShell>{children}</AuthShell>
    </AuthModeProvider>
  );
}
