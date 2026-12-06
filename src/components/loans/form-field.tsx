import React from 'react';
import { Label } from '@/components/ui/label';

/** Labelled form row with an optional validation message, shared by the loan dialogs. */
export function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-1.5 block text-[13px] font-medium text-[var(--text-secondary)]">
        {label}
      </Label>
      {children}
      {error && <p className="mt-1 text-[11px] text-[var(--apple-red)]">{error}</p>}
    </div>
  );
}
