import React from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between md:mb-7">
      <div className="flex-1 min-w-0">
        {/* On phones the sticky app header already shows the page title. */}
        <h1 className="sr-only md:not-sr-only md:block text-[32px] font-extrabold tracking-[-0.8px] text-[var(--text-primary)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed tracking-[-0.1px] md:mt-1.5">
            {description}
          </p>
        )}
        {/* Gradient accent line */}
        <div
          className="mt-3 hidden h-0.5 w-12 rounded-full md:block"
          style={{ background: "var(--gradient-blue)" }}
        />
      </div>
      {action && (
        <div className="page-header-action flex flex-shrink-0 items-center gap-2.5">
          {action}
        </div>
      )}
    </div>
  );
}
