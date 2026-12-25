"use client";

import { Sprout } from "lucide-react";
import { TreePersonDetails } from "@/components/tree-person-details";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { addPersonAction } from "@/lib/tree-actions";
import { addPersonSchema } from "@/lib/tree-form-schemas";

const backdrop = "flex min-h-full flex-col items-center justify-center bg-canvas bg-[radial-gradient(var(--canvas-dot)_1px,transparent_1px)] bg-[size:24px_24px] px-4 py-8";

/** Places waiting for the family, joined to the first person like they will be on the canvas. */
function Places({ labels, side }: { labels: string[]; side: "above" | "below" }) {
  const line = "border-edge-parent/45";
  return <div aria-hidden="true" className={`flex w-full max-w-md flex-col items-center ${side === "above" ? "" : "flex-col-reverse"} [@media(max-height:44rem)]:hidden`}>
    <div className="flex gap-16">{labels.map((label) => <div key={label} className="flex h-28 w-24 flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border-strong/60 bg-canvas text-sm text-muted-foreground">
      <span className="size-10 rounded-full border border-dashed border-border-strong/60" />{label}</div>)}</div>
    {side === "above" ? <div className={`-mt-14 h-14 w-16 border-t-2 ${line}`}><div className={`mx-auto h-24 w-0 border-l-2 ${line}`} /></div>
      : <div className={`h-5 w-40 rounded-t-xl border-2 border-b-0 ${line}`} />}
    <div className={`h-6 w-0 border-l-2 ${line} ${side === "above" ? "mt-10" : ""}`} />
  </div>;
}

export function TreeEmptyStart({ treeId, canEdit, onAdded }: { treeId: string; canEdit: boolean; onAdded: (id: string) => void }) {
  if (!canEdit) return <div className={backdrop}><div className="floating flex max-w-md flex-col items-center gap-3 rounded-3xl px-8 py-10 text-center">
    <Sprout aria-hidden="true" className="size-8 text-primary" />
    <h2 className="section-title">Este árbol está por brotar</h2>
    <p className="text-muted-foreground">Tienes acceso de lectura. En cuanto alguien agregue a la primera persona, la verás aquí.</p>
  </div></div>;
  return <div className={backdrop}>
    <Places labels={["Madre", "Padre"]} side="above" />
    <FirstPerson treeId={treeId} onAdded={onAdded} />
    <Places labels={["Hija", "Hijo"]} side="below" />
  </div>;
}

function FirstPerson({ treeId, onAdded }: { treeId: string; onAdded: (id: string) => void }) {
  const { form: { register, formState }, submit, error, pending, errors } = useActionForm({
    schema: addPersonSchema, action: addPersonAction,
    defaultValues: { treeId, displayName: "", givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown" },
    onSuccess: ({ id }) => onAdded(id),
  });
  useUnsavedGuard(formState.isDirty && !pending && !formState.isSubmitSuccessful);
  return <form noValidate onSubmit={submit} className="floating w-full max-w-md space-y-5 rounded-3xl p-6 sm:p-8">
    <div className="space-y-2 text-center">
      <h2 className="font-heading text-[2rem] leading-tight font-medium tracking-[-0.02em]">¿Por quién empezamos?</h2>
      <p className="text-muted-foreground">Puede ser por ti. Desde esa persona irás agregando a su familia.</p>
    </div>
    <Field label="Nombre" error={errors.displayName?.message}>{(field) => <Input {...field} {...register("displayName")} className="h-12 sm:text-base" maxLength={120} autoComplete="name" autoCapitalize="words" placeholder="Nombre y apellidos" disabled={pending} />}</Field>
    <TreePersonDetails disabled={pending} fields={{ givenName: register("givenName"), familyName: register("familyName"), lifeStatus: register("lifeStatus"), whereaboutsStatus: register("whereaboutsStatus") }} />
    <FormError>{error}</FormError>
    <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Agregando…" : "Agregar primera persona"}</Button>
  </form>;
}
