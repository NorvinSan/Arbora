"use client";

import { useId, useRef } from "react";
import { useRouter } from "next/navigation";
import { Controller, useWatch } from "react-hook-form";
import { z } from "zod";
import { Choices } from "@/components/people-choices";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { foldText } from "@/lib/fold-text";
import { lifeStatusLabels, lifeYears, partnershipKindLabels, relationTypeLabels, whereaboutsLabels } from "@/lib/labels";
import { addPersonAction } from "@/lib/tree-actions";
import { addPersonSchema, createParentChildSchema, createPartnershipSchema } from "@/lib/tree-form-schemas";
import { addRelativeAction } from "@/lib/tree-relative-actions";

const schema = addPersonSchema.extend({
  relation: z.enum(["none", "child", "parent", "partner"]),
  anchorId: z.string(),
  otherParentId: z.string(),
  relationType: createParentChildSchema.shape.relationType,
  kind: createPartnershipSchema.shape.kind,
}).refine((value) => value.relation === "none" || value.anchorId, { path: ["anchorId"], message: "Elige a la persona o marca «Todavía no lo sé»." });

const relations: { value: z.input<typeof schema>["relation"]; label: string }[] = [
  { value: "none", label: "Todavía no lo sé" }, { value: "child", label: "Es hijo o hija de…" },
  { value: "parent", label: "Es madre o padre de…" }, { value: "partner", label: "Es pareja de…" },
];

export const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>);

export function AddPersonDialog({ treeId, people, couples, initialName = "", onClose }: {
  treeId: string; people: PickablePerson[]; couples: [string, string][]; initialName?: string; onClose: () => void;
}) {
  const router = useRouter();
  const formId = useId();
  const nameInput = useRef<HTMLInputElement | null>(null);
  const { form, submit, error, pending, errors } = useActionForm({
    schema,
    defaultValues: {
      treeId, displayName: initialName, givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown",
      relation: "none", anchorId: "", otherParentId: "", relationType: "biological", kind: "partnership",
    },
    action: ({ relation, anchorId, otherParentId, relationType, kind, treeId, ...person }) => relation === "none" ? addPersonAction({ treeId, ...person })
      : addRelativeAction({ treeId, anchorId, relationship: relation, personMode: "new", existingId: "", person, relationType, kind, startDate: "", endDate: "", otherParentId: relation === "child" ? otherParentId : "" }),
    onSuccess: ({ id }, { displayName }) => {
      onClose();
      router.refresh();
      toast(`${displayName} ya forma parte del árbol.`, { action: { label: "Ver en el árbol", onClick: () => router.push(`/dashboard/trees/${treeId}?person=${id}`) } });
    },
  });
  const { register, control, setValue, formState } = form;
  const [name, relation, anchorId, otherParentId] = useWatch({ control, name: ["displayName", "relation", "anchorId", "otherParentId"] });
  const mayClose = useUnsavedGuard(formState.isDirty && !pending);

  const sameName = foldText(name) ? people.filter((person) => foldText(person.displayName) === foldText(name)) : [];
  const partners = relation === "child" && anchorId ? people.filter((person) => couples.some(([a, b]) => (a === anchorId && b === person.id) || (b === anchorId && a === person.id))) : [];
  const { ref: registerName, ...nameField } = register("displayName");

  return <Modal open onOpenChange={(open) => { if (!open) onClose(); }} title="Agregar persona" description="Basta con un nombre. El resto puede esperar." size="md"
    busy={pending} onRequestClose={mayClose} initialFocusRef={nameInput}
    footer={<>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => { if (mayClose()) onClose(); }}>Cancelar</Button>
      <Button type="submit" form={formId} disabled={pending}>{pending ? "Agregando…" : "Agregar persona"}</Button>
    </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-6">
      <div className="space-y-2">
        <Field label="Nombre" error={errors.displayName?.message}>
          {(field) => <Input {...field} {...nameField} ref={(element) => { registerName(element); nameInput.current = element; }} placeholder="Como la conoce la familia" autoComplete="off" disabled={pending} />}
        </Field>
        <div aria-live="polite">{sameName.length > 0 && <p className="rounded-lg bg-copper-tint px-3 py-2.5 text-sm">
          Ya hay {sameName.length === 1 ? "una persona" : `${sameName.length} personas`} con este nombre{sameName.length === 1 && lifeYears(sameName[0]) ? ` (${lifeYears(sameName[0])})` : ""}. Si es otra persona, sigue adelante; si no, <a className="text-link" href={`/dashboard/trees/${treeId}/people/${sameName[0].id}`} target="_blank" rel="noreferrer">mira su perfil</a>.
        </p>}</div>
      </div>

      {people.length > 0 && <div className="space-y-4">
        <Choices legend="¿De quién es familiar?" options={relations} value={relation} disabled={pending}
          onChange={(next) => { setValue("relation", next, { shouldDirty: true }); form.clearErrors("anchorId"); }} />
        {relation !== "none" && <>
          <Controller control={control} name="anchorId" render={({ field }) => <PersonPicker treeId={treeId} people={people} value={field.value ? [field.value] : []} disabled={pending} error={errors.anchorId?.message}
            label={relation === "child" ? "Su madre o padre" : relation === "parent" ? "Su hijo o hija" : "Su pareja"}
            onChange={([id = ""]) => { field.onChange(id); setValue("otherParentId", ""); if (id) form.clearErrors("anchorId"); }} />} />
          {partners.length > 0 && <Choices legend="¿Y su otra madre o padre?" value={otherParentId} disabled={pending} onChange={(next) => setValue("otherParentId", next, { shouldDirty: true })}
            options={[{ value: "", label: "Otra persona o no lo sé" }, ...partners.map((person) => ({ value: person.id, label: person.displayName }))]} />}
          {relation === "partner" ? <Field label="Tipo de relación">{(field) => <NativeSelect {...field} disabled={pending} {...register("kind")}>{options(partnershipKindLabels)}</NativeSelect>}</Field>
            : <Field label="Tipo de parentesco">{(field) => <NativeSelect {...field} disabled={pending} {...register("relationType")}>{options(relationTypeLabels)}</NativeSelect>}</Field>}
        </>}
      </div>}

      <details className="border-t pt-2">
        <summary className="flex min-h-11 items-center text-sm font-medium text-primary marker:content-none">Agregar más datos<span className="ml-2 font-normal text-muted-foreground">(opcional)</span></summary>
        <div className="grid gap-4 pt-2 pb-1 sm:grid-cols-2">
          <Field label="Nombre de pila" error={errors.givenName?.message}>{(field) => <Input {...field} maxLength={120} disabled={pending} {...register("givenName")} />}</Field>
          <Field label="Apellidos" error={errors.familyName?.message}>{(field) => <Input {...field} maxLength={120} disabled={pending} {...register("familyName")} />}</Field>
          <Field label="¿Vive?">{(field) => <NativeSelect {...field} disabled={pending} {...register("lifeStatus")}>{options({ unknown: lifeStatusLabels.unknown, living: lifeStatusLabels.living, deceased: lifeStatusLabels.deceased })}</NativeSelect>}</Field>
          <Field label="Paradero">{(field) => <NativeSelect {...field} disabled={pending} {...register("whereaboutsStatus")}>{options({ unknown: whereaboutsLabels.unknown, known: whereaboutsLabels.known, missing: whereaboutsLabels.missing })}</NativeSelect>}</Field>
        </div>
      </details>
      <FormError>{error}</FormError>
    </form>
  </Modal>;
}
