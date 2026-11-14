/**
 * Fallback for dashboard sub-pages (Expenses, Budgets, Settings…). It follows the shared
 * PageHeader + card layout; the dashboard home has its own skeleton in (overview)/loading.tsx.
 */
export default function DashboardPageLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-7">
        <div className="skeleton h-8 w-48 !rounded-xl sm:h-9" />
        <div className="skeleton mt-3 h-4 w-72 max-w-full !rounded-full" />
        <div className="mt-3 h-0.5 w-12 rounded-full opacity-40" style={{ background: "var(--gradient-blue)" }} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className={`apple-card p-5 ${card === 2 ? "hidden lg:block" : ""}`}>
            <div className="skeleton h-3.5 w-20 !rounded-full" />
            <div className="skeleton mt-3 h-7 w-28 !rounded-lg" />
          </div>
        ))}
      </div>

      <div className="apple-card mt-6 overflow-hidden">
        <div className="divide-y divide-[var(--separator)]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center gap-3 px-5 py-4">
              <div className="skeleton h-10 w-10 flex-none !rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-2/5 !rounded-full" />
                <div className="skeleton h-3 w-1/4 !rounded-full" />
              </div>
              <div className="skeleton h-4 w-20 !rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
