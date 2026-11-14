/**
 * Mirrors the dashboard layout (MobileDashboard below md, the desktop workspace above)
 * using the same containers and CSS classes, so nothing jumps when the data arrives.
 * It renders inside DashboardShell's content area, so it adds no padding or background of its own.
 */

function Bar({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

function MobileDashboardSkeleton() {
  return (
    <div className="mobile-dashboard md:hidden">
      <section className="mobile-balance-card">
        <div className="flex h-5 items-center justify-center">
          <Bar className="h-3.5 w-32 !rounded-full" />
        </div>
        <Bar className="mx-auto mb-[15px] mt-2 h-[54px] w-52 !rounded-2xl" />
        <Bar className="mx-auto h-[38px] w-56 !rounded-full" />
        <div className="mobile-quick-actions mt-5">
          <Bar className="h-12 !rounded-2xl" />
          <Bar className="h-12 !rounded-2xl" />
        </div>
      </section>

      <section className="mobile-stat-grid">
        {[0, 1].map((card) => (
          <div key={card} className="mobile-stat-card">
            <Bar className="h-[34px] w-[34px] !rounded-xl" />
            <Bar className="mt-[18px] h-3.5 w-16 !rounded-full" />
            <Bar className="mt-2 h-7 w-24 !rounded-lg" />
          </div>
        ))}
      </section>

      <section className="mobile-glass-card pb-5">
        <div className="flex items-center justify-between">
          <Bar className="h-5 w-36 !rounded-full" />
          <Bar className="h-4 w-16 !rounded-full" />
        </div>
        <Bar className="mt-5 h-3 !rounded-full" />
        <div className="mt-4 space-y-3.5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <Bar className="h-2.5 w-2.5 !rounded-full" />
              <Bar className="h-3.5 flex-1 !rounded-full" />
              <Bar className="h-3.5 w-16 !rounded-full" />
            </div>
          ))}
        </div>
      </section>

      <section className="mobile-glass-card pb-3">
        <div className="flex items-center justify-between">
          <Bar className="h-5 w-40 !rounded-full" />
          <Bar className="h-4 w-14 !rounded-full" />
        </div>
        <div className="mt-2 divide-y divide-[var(--separator)]">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-3 py-3">
              <Bar className="h-10 w-10 flex-none !rounded-xl" />
              <div className="flex-1 space-y-2">
                <Bar className="h-3.5 w-3/5 !rounded-full" />
                <Bar className="h-3 w-2/5 !rounded-full" />
              </div>
              <Bar className="h-4 w-16 !rounded-full" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function DesktopDashboardSkeleton() {
  return (
    <div className="desktop-dashboard hidden space-y-8 md:block">
      {/* Greeting + actions */}
      <header className="desktop-dashboard-header">
        <div className="min-w-0 flex-1">
          <Bar className="mb-3 h-3 w-40 !rounded-full" />
          <Bar className="h-10 w-full max-w-[420px] !rounded-2xl" />
          <Bar className="mt-3 h-4 w-72 !rounded-full" />
        </div>
        <div className="desktop-dashboard-actions">
          <Bar className="h-[42px] w-[132px] !rounded-[14px]" />
          <Bar className="h-[42px] w-[140px] !rounded-[14px]" />
        </div>
      </header>

      {/* Summary: balance hero + three stat cards */}
      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0a84ff] via-[#0066e0] to-[#4b3fd1] p-6 shadow-[0_16px_40px_rgba(0,90,200,0.22)] md:col-span-3 xl:col-span-1">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10" />
          <div className="relative motion-safe:animate-pulse">
            <div className="h-[18px] w-36 rounded-full bg-white/30" />
            <div className="mt-2 h-[34px] w-48 rounded-xl bg-white/35" />
            <div className="mt-2.5 space-y-1.5">
              <div className="h-4 w-full max-w-[240px] rounded-full bg-white/25" />
              <div className="h-4 w-40 rounded-full bg-white/25" />
            </div>
            <div className="mt-5 h-2 rounded-full bg-white/20" />
            <div className="mt-2 flex justify-between">
              <div className="h-[18px] w-20 rounded-full bg-white/25" />
              <div className="h-[18px] w-20 rounded-full bg-white/25" />
            </div>
          </div>
        </div>
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="flex flex-col rounded-[24px] border border-[var(--separator)] bg-[var(--bg-secondary)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between">
              <Bar className="h-10 w-10 !rounded-xl" />
              <Bar className="h-5 w-14 !rounded-full" />
            </div>
            <div className="mt-5">
              <Bar className="h-3.5 w-24 !rounded-full" />
              <Bar className="mt-2.5 h-7 w-28 !rounded-lg" />
              <Bar className="mt-2.5 h-3 w-32 !rounded-full" />
            </div>
          </div>
        ))}
      </section>

      {/* Analytics */}
      <section className="desktop-analytics-section">
        <div className="desktop-section-title">
          <div>
            <Bar className="mb-2 h-3 w-16 !rounded-full" />
            <Bar className="h-6 w-44 !rounded-lg" />
          </div>
          <Bar className="h-7 w-28 !rounded-full" />
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="apple-card self-start p-6 pb-3 lg:col-span-2">
            <Bar className="h-5 w-32 !rounded-full" />
            <Bar className="mt-2 h-3.5 w-48 !rounded-full" />
            <Bar className="mt-5 h-[250px] !rounded-2xl" />
          </div>
          <div className="apple-card p-6">
            <Bar className="h-5 w-44 !rounded-full" />
            <Bar className="mt-2 h-3.5 w-32 !rounded-full" />
            <div className="mt-6 flex h-[220px] items-center justify-center">
              <div className="skeleton h-[190px] w-[190px] !rounded-full" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-2 gap-y-3 px-2">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <Bar key={item} className="h-3.5 !rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recent transactions */}
      <section className="desktop-transactions-section">
        <div className="apple-card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <Bar className="h-5 w-44 !rounded-full" />
              <Bar className="mt-2 h-3.5 w-56 !rounded-full" />
            </div>
            <Bar className="h-8 w-48 !rounded-full" />
          </div>
          <div className="mt-5 divide-y divide-[var(--separator)] border-t border-[var(--separator)]">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-4 px-5 py-3.5">
                <Bar className="h-8 w-8 flex-none !rounded-full" />
                <Bar className="h-3.5 w-48 !rounded-full" />
                <Bar className="ml-auto hidden h-3.5 w-24 !rounded-full lg:block" />
                <Bar className="h-3.5 w-20 !rounded-full" />
                <Bar className="h-4 w-20 !rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DashboardLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
      <MobileDashboardSkeleton />
      <DesktopDashboardSkeleton />
    </div>
  );
}
