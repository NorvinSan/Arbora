"use client";

import { useState } from "react";
import { cn } from "cn";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatLongDate, isValidHistoricalDate, months, type DateQualifier } from "@/lib/historical-date";

const qualifiers: { value: DateQualifier; label: string }[] = [
  { value: "exact", label: "Exacta" }, { value: "approximate", label: "Aproximada" }, { value: "before", label: "Antes de" }, { value: "after", label: "Después de" },
];

/** What is still being typed ("19", a day without a month) is passed on as is, so validation can explain it. */
function join(year: string, month: string, day: string) {
  if (!year && !month && !day) return "";
  const y = year.length === 4 ? year : year || "?";
  if (day) return `${y}-${month || "?"}-${day.padStart(2, "0")}`;
  return month ? `${y}-${month}` : y;
}

/**
 * Day, month and year, where only the year is needed. `value` is "", "AAAA", "AAAA-MM" or "AAAA-MM-DD".
 * Pass `qualifier` + `onQualifierChange` to offer "Aproximada / Antes de / Después de".
 */
export function HistoricalDateField({ legend, value, onChange, qualifier, onQualifierChange, error, disabled, optional = true, className }: {
  legend: string; value: string; onChange: (value: string) => void;
  qualifier?: DateQualifier; onQualifierChange?: (value: DateQualifier) => void;
  error?: string; disabled?: boolean; optional?: boolean; className?: string;
}) {
  const [parts, setParts] = useState(() => { const [year = "", month = "", day = ""] = value.split("-"); return { year, month, day }; });
  const [seen, setSeen] = useState(value);
  if (value !== seen) { // Reset from outside (form.reset).
    setSeen(value);
    if (value !== join(parts.year, parts.month, parts.day)) { const [year = "", month = "", day = ""] = value.split("-"); setParts({ year, month, day }); }
  }
  function update(next: Partial<typeof parts>) {
    const merged = { ...parts, ...next };
    setParts(merged);
    const joined = join(merged.year, merged.month, merged.day);
    setSeen(joined);
    onChange(joined);
  }
  const digits = (text: string, length: number) => text.replace(/\D/g, "").slice(0, length);
  const valid = value !== "" && isValidHistoricalDate(value);
  const [year, month, day] = valid ? value.split("-").map(Number) : [];

  return <fieldset disabled={disabled} className={cn("min-w-0 space-y-2", className)}>
    <legend className="mb-1.5 text-sm font-medium">{legend}{optional && <span className="ml-2 font-normal text-muted-foreground">(opcional)</span>}</legend>
    <div className="grid grid-cols-[4rem_minmax(0,1fr)_5.5rem] gap-2">
      <Input aria-label={`${legend}: día`} placeholder="Día" inputMode="numeric" value={parts.day} aria-invalid={!!error} onChange={(event) => update({ day: digits(event.target.value, 2) })} />
      <NativeSelect aria-label={`${legend}: mes`} value={parts.month} aria-invalid={!!error} onChange={(event) => update({ month: event.target.value })}>
        <option value="">Mes</option>{months.map((name, index) => <option key={name} value={String(index + 1).padStart(2, "0")}>{name[0].toUpperCase() + name.slice(1)}</option>)}
      </NativeSelect>
      <Input aria-label={`${legend}: año`} placeholder="Año" inputMode="numeric" value={parts.year} aria-invalid={!!error} onChange={(event) => update({ year: digits(event.target.value, 4) })}
        onPaste={(event) => { // A full date pasted into the year: 15/06/1990.
          const match = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*$/.exec(event.clipboardData.getData("text"));
          if (match) { event.preventDefault(); update({ day: match[1], month: match[2].padStart(2, "0"), year: match[3] }); }
        }} />
    </div>
    {onQualifierChange && value !== "" && <div role="radiogroup" aria-label={`${legend}: precisión`} className="flex flex-wrap gap-1.5">
      {qualifiers.map((item) => <label key={item.value} className="cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition-colors has-checked:border-primary has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-coarse:py-2.5">
        <input type="radio" className="sr-only" name={`${legend}-qualifier`} value={item.value} checked={(qualifier ?? "exact") === item.value} onChange={() => onQualifierChange(item.value)} />{item.label}
      </label>)}
    </div>}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
      : valid && <p className="text-sm text-muted-foreground">Se mostrará como «{formatLongDate(year, month ?? null, day ?? null, qualifier ?? "exact")}».</p>}
  </fieldset>;
}
