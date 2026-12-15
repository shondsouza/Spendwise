"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";

/* ------------------------------------------------------------------ */
/* Section + rows                                                      */
/* ------------------------------------------------------------------ */

export function SettingsSection({
  id,
  icon: Icon,
  tone,
  title,
  description,
  danger,
  children,
}: {
  id: string;
  icon: LucideIcon;
  /** CSS colour for the icon chip, e.g. "var(--apple-blue)". */
  tone: string;
  title: string;
  description?: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className="scroll-mt-[72px] lg:scroll-mt-6">
      <div className="mb-2.5 flex items-center gap-3 px-1">
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded-[10px]"
          style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)` }}
        >
          <Icon className="h-[17px] w-[17px]" style={{ color: tone }} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2
            id={headingId}
            className={cn(
              "text-[16px] font-bold tracking-[-0.3px]",
              danger ? "text-[var(--apple-red)]" : "text-[var(--text-primary)]"
            )}
          >
            {title}
          </h2>
          {description && (
            <p className="text-[12.5px] leading-snug text-[var(--text-secondary)]">{description}</p>
          )}
        </div>
      </div>
      <div
        className={cn(
          "settings-group divide-y divide-[var(--separator)] overflow-hidden",
          danger && "settings-group--danger"
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function SettingsRow({
  title,
  description,
  icon: Icon,
  htmlFor,
  stackOnMobile,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Associates the title with a form control (Select trigger, Input). */
  htmlFor?: string;
  /** Put the control under the text on narrow screens — for selects and inputs. */
  stackOnMobile?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  const TitleTag = htmlFor ? "label" : "p";
  return (
    <div
      className={cn(
        "flex min-h-[64px] gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5",
        stackOnMobile ? "flex-col sm:flex-row sm:items-center" : "items-center",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {Icon && (
          <Icon className="mt-0.5 h-[18px] w-[18px] flex-none text-[var(--text-tertiary)]" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <TitleTag
            htmlFor={htmlFor}
            className="block text-[15px] font-medium tracking-[-0.2px] text-[var(--text-primary)]"
          >
            {title}
          </TitleTag>
          {description && (
            <div className="mt-0.5 text-[13px] leading-snug text-[var(--text-secondary)]">
              {description}
            </div>
          )}
        </div>
      </div>
      {children !== undefined && (
        <div className={cn("flex flex-none items-center gap-2", stackOnMobile && "w-full sm:w-auto")}>
          {children}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

export function SettingSwitch({
  checked,
  label,
  disabled,
  onCheckedChange,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative h-[31px] w-[51px] flex-none rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(0,122,255,0.2)] disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-[var(--apple-blue)]" : "bg-[rgba(120,120,128,0.32)]"
      )}
    >
      <span
        className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transition-[left] duration-200"
        style={{ left: checked ? "calc(100% - 29px)" : "2px" }}
      />
    </button>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  className,
}: {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled}
      className={cn(
        "flex w-full rounded-[11px] bg-[rgba(120,120,128,0.12)] p-[3px] sm:w-auto",
        disabled && "pointer-events-none opacity-50",
        className
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "flex min-h-[32px] flex-1 items-center justify-center gap-1.5 rounded-[8px] px-3 text-[13px] font-semibold tracking-[-0.1px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)] sm:flex-none",
              selected
                ? "lg-pill-active text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section tabs: a sidebar on desktop, a scrolling chip row on phones   */
/* ------------------------------------------------------------------ */

export interface NavSection {
  id: string;
  label: string;
  icon: LucideIcon;
  danger?: boolean;
}

export function SettingsNav<T extends string>({
  sections,
  active,
  onSelect,
  orientation = "vertical",
}: {
  sections: readonly (NavSection & { id: T })[];
  active: T;
  onSelect: (id: T) => void;
  orientation?: "vertical" | "horizontal";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const vertical = orientation === "vertical";

  // Keep the selected chip visible in the scrolling row.
  useEffect(() => {
    if (vertical) return;
    const index = sections.findIndex((section) => section.id === active);
    const chip = refs.current[index];
    const row = chip?.parentElement;
    if (chip && row) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [active, sections, vertical]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const next = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!next) return;
    event.preventDefault();
    const target = (index + next + sections.length) % sections.length;
    onSelect(sections[target].id);
    refs.current[target]?.focus();
  };

  return (
    <div
      role={vertical ? "tablist" : "navigation"}
      aria-label="Settings sections"
      aria-orientation={vertical ? orientation : undefined}
      className={cn(
        vertical
          ? "sticky top-2 space-y-0.5"
          : "-mx-4 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 [mask-image:linear-gradient(to_right,transparent,black_14px,black_calc(100%-28px),transparent)] [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
      )}
    >
      {sections.map(({ id, label, icon: Icon, danger }, index) => {
        const selected = active === id;
        return (
          <button
            key={id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={vertical ? `settings-tab-${id}` : undefined}
            type="button"
            role={vertical ? "tab" : undefined}
            aria-selected={vertical ? selected : undefined}
            aria-current={!vertical && selected ? "true" : undefined}
            aria-controls={vertical ? "settings-panel" : undefined}
            tabIndex={vertical && !selected ? -1 : 0}
            onClick={() => onSelect(id)}
            onKeyDown={vertical ? (event) => handleKeyDown(event, index) : undefined}
            className={cn(
              "flex items-center font-medium tracking-[-0.2px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--apple-blue)]",
              vertical
                ? "w-full gap-2.5 rounded-[10px] px-3 py-2 text-left text-[14px]"
                : "min-h-[36px] flex-none snap-start gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px]",
              selected
                ? vertical
                  ? "bg-[rgba(0,122,255,0.1)] text-[var(--apple-blue)]"
                  : "bg-[var(--apple-blue)] text-white shadow-[0_4px_12px_rgba(0,122,255,0.25)]"
                : cn(
                    vertical
                      ? "hover:bg-[rgba(120,120,128,0.1)]"
                      : "bg-[rgba(120,120,128,0.12)] hover:bg-[rgba(120,120,128,0.18)]",
                    danger
                      ? "text-[var(--apple-red)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )
            )}
          >
            <Icon className={cn("flex-none", vertical ? "h-4 w-4" : "h-3.5 w-3.5")} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation for destructive actions                                */
/* ------------------------------------------------------------------ */

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  busyLabel,
  busy,
  confirmPhrase,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  busyLabel: string;
  busy: boolean;
  /** When set, the user must type this exactly before confirming. */
  confirmPhrase?: string;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const phraseMatches = !confirmPhrase || typed.trim() === confirmPhrase;

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="!text-left text-[var(--apple-red)]">{title}</DialogTitle>
          <DialogDescription asChild className="text-left text-[14px] leading-relaxed">
            <div>{description}</div>
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5 pt-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (phraseMatches && !busy) onConfirm();
          }}
        >
          {children}
          {confirmPhrase && (
            <div className="space-y-2">
              <label htmlFor={inputId} className="block text-[13px] text-[var(--text-secondary)]">
                Type <span className="font-mono font-semibold text-[var(--text-primary)]">{confirmPhrase}</span> to confirm
              </label>
              <Input
                id={inputId}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={busy}
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!phraseMatches || busy}
              className="bg-[var(--apple-red)] text-white hover:bg-[#e6352b]"
            >
              {busy ? busyLabel : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
