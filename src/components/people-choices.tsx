"use client";

import { useId, type ReactNode } from "react";
import { cn } from "cn";

/** A short set of exclusive options shown as chips. */
export function Choices<T extends string>({ legend, hideLegend = false, options, value, onChange, disabled, className }: {
  legend: string; hideLegend?: boolean; options: { value: T; label: ReactNode; count?: number }[];
  value: T; onChange: (value: T) => void; disabled?: boolean; className?: string;
}) {
  const name = useId();
  return <fieldset disabled={disabled} className={cn("min-w-0", className)}>
    <legend className={hideLegend ? "sr-only" : "mb-2 text-sm font-medium"}>{legend}</legend>
    <div className="flex flex-wrap gap-2">
      {options.map((option) => <label key={option.value} className="relative inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-coarse:min-h-11">
        <input type="radio" className="sr-only" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
        <span className="min-w-0 truncate">{option.label}</span>
        {option.count !== undefined && <span className="text-muted-foreground tabular-nums">{option.count}</span>}
      </label>)}
    </div>
  </fieldset>;
}
