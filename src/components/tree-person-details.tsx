import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { lifeStatusLabels, whereaboutsLabels } from "@/lib/labels";

/** Optional data, folded away. Opens by itself when something inside needs correcting. */
export function TreeDetails({ label, invalid, children }: { label: string; invalid?: boolean; children: ReactNode }) {
  return <details open={invalid || undefined} className="group border-t pt-1">
    <summary className="flex min-h-11 list-none items-center gap-2 rounded-lg text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
      <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />{label}<span className="font-normal text-muted-foreground">(opcional)</span>
    </summary>
    <div className="space-y-5 pt-2 pb-1">{children}</div>
  </details>;
}

const options = <T extends string>(labels: Record<T, string>, order: T[]) => order.map((value) => <option key={value} value={value}>{labels[value]}</option>);

export function TreePersonDetails({ fields, disabled }: { fields: Record<"givenName" | "familyName" | "lifeStatus" | "whereaboutsStatus", UseFormRegisterReturn>; disabled: boolean }) {
  return <TreeDetails label="Agregar más datos">
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nombre de pila">{(field) => <Input {...field} maxLength={120} autoComplete="off" disabled={disabled} {...fields.givenName} />}</Field>
      <Field label="Apellidos">{(field) => <Input {...field} maxLength={120} autoComplete="off" disabled={disabled} {...fields.familyName} />}</Field>
      <Field label="¿Vive?">{(field) => <NativeSelect {...field} disabled={disabled} {...fields.lifeStatus}>{options(lifeStatusLabels, ["unknown", "living", "deceased"])}</NativeSelect>}</Field>
      <Field label="Paradero">{(field) => <NativeSelect {...field} disabled={disabled} {...fields.whereaboutsStatus}>{options(whereaboutsLabels, ["unknown", "known", "missing"])}</NativeSelect>}</Field>
    </div>
  </TreeDetails>;
}
