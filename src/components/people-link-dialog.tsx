"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { Controller, useWatch } from "react-hook-form";
import { z } from "zod";
import { HistoricalDateField } from "@/components/historical-date-field";
import { options } from "@/components/people-add-dialog";
import { Choices } from "@/components/people-choices";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { partnershipKindLabels, relationTypeLabels } from "@/lib/labels";
import { createParentChildAction, createPartnershipAction } from "@/lib/relation-actions";
import { createParentChildSchema, createPartnershipSchema } from "@/lib/tree-form-schemas";

const { kind, startQualifier, endQualifier } = createPartnershipSchema.shape;
const schema = z.object({
  bond: z.enum(["parent", "partner"]),
  firstId: z.string().min(1, "Elige a una persona."), secondId: z.string().min(1, "Elige a una persona."),
  relationType: createParentChildSchema.shape.relationType,
  kind, startDate: z.string(), startQualifier, endDate: z.string(), endQualifier,
}).superRefine(({ firstId, secondId, ...value }, ctx) => {
  if (value.bond !== "partner") return;
  // The dates only count, and only show their errors, for a couple. Their rules stay in one place.
  const checked = createPartnershipSchema.safeParse({ ...value, treeId: firstId, personAId: firstId, personBId: secondId });
  for (const issue of checked.error?.issues ?? []) if (issue.path[0] === "startDate" || issue.path[0] === "endDate") ctx.addIssue({ code: "custom", path: [issue.path[0]], message: issue.message });
});

/** Links two people who are already in the tree. */
export function LinkPeopleDialog({ treeId, people, onClose }: { treeId: string; people: PickablePerson[]; onClose: () => void }) {
  const router = useRouter();
  const formId = useId();
  const nameOf = (id: string) => people.find((person) => person.id === id)?.displayName ?? "";
  const { form, submit, error, setError, pending, errors } = useActionForm({
    schema,
    defaultValues: { bond: "parent", firstId: "", secondId: "", relationType: "biological", kind: "partnership", startDate: "", startQualifier: "exact", endDate: "", endQualifier: "exact" },
    action: ({ bond, firstId, secondId, relationType, ...couple }) => bond === "parent" ? createParentChildAction({ treeId, parentId: firstId, childId: secondId, relationType })
      : createPartnershipAction({ treeId, personAId: firstId, personBId: secondId, ...couple }),
    onSuccess: (_, { bond, firstId, secondId }) => {
      onClose();
      router.refresh();
      toast(bond === "parent" ? `${nameOf(firstId)} ahora es madre o padre de ${nameOf(secondId)}.` : `${nameOf(firstId)} y ${nameOf(secondId)} ahora son pareja en el árbol.`,
        { action: { label: "Ver en el árbol", onClick: () => router.push(`/dashboard/trees/${treeId}?person=${firstId}`) } });
    },
  });
  const { control, register, setValue, formState } = form;
  const [bond, firstId, secondId, startQualifierValue, endQualifierValue] = useWatch({ control, name: ["bond", "firstId", "secondId", "startQualifier", "endQualifier"] });
  const mayClose = useUnsavedGuard(formState.isDirty && !pending);
  const parent = bond === "parent";

  return <Modal open onOpenChange={(open) => { if (!open) onClose(); }} title="Vincular a dos personas" description="Para familiares que ya están en el árbol." size="lg" busy={pending} onRequestClose={mayClose}
    footer={<>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => { if (mayClose()) onClose(); }}>Cancelar</Button>
      <Button type="submit" form={formId} disabled={pending}>{pending ? "Vinculando…" : "Vincular"}</Button>
    </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-6">
      <Choices legend="¿Qué las une?" value={bond} disabled={pending} onChange={(next) => { setValue("bond", next, { shouldDirty: true }); setError(""); }}
        options={[{ value: "parent", label: "Una es madre o padre de la otra" }, { value: "partner", label: "Son o fueron pareja" }]} />
      <div className="grid gap-6 md:grid-cols-2">
        <Controller control={control} name="firstId" render={({ field }) => <PersonPicker treeId={treeId} label={parent ? "Madre o padre" : "Una persona"} people={people.filter((person) => person.id !== secondId)}
          value={field.value ? [field.value] : []} onChange={([id = ""]) => { field.onChange(id); form.clearErrors("firstId"); setError(""); }} disabled={pending} error={errors.firstId?.message} />} />
        <Controller control={control} name="secondId" render={({ field }) => <PersonPicker treeId={treeId} label={parent ? "Hijo o hija" : "Su pareja"} people={people.filter((person) => person.id !== firstId)}
          value={field.value ? [field.value] : []} onChange={([id = ""]) => { field.onChange(id); form.clearErrors("secondId"); setError(""); }} disabled={pending} error={errors.secondId?.message} />} />
      </div>
      {parent ? <Field label="Tipo de parentesco" className="md:max-w-xs">{(field) => <NativeSelect {...field} disabled={pending} {...register("relationType")}>{options(relationTypeLabels)}</NativeSelect>}</Field> : <>
        <Field label="Tipo de relación" className="md:max-w-xs">{(field) => <NativeSelect {...field} disabled={pending} {...register("kind")}>{options(partnershipKindLabels)}</NativeSelect>}</Field>
        <div className="grid gap-6 md:grid-cols-2">
          <Controller control={control} name="startDate" render={({ field }) => <HistoricalDateField legend="Desde" value={field.value} onChange={field.onChange} qualifier={startQualifierValue} onQualifierChange={(next) => setValue("startQualifier", next, { shouldDirty: true })} disabled={pending} error={errors.startDate?.message} />} />
          <Controller control={control} name="endDate" render={({ field }) => <HistoricalDateField legend="Hasta" value={field.value} onChange={field.onChange} qualifier={endQualifierValue} onQualifierChange={(next) => setValue("endQualifier", next, { shouldDirty: true })} disabled={pending} error={errors.endDate?.message} />} />
        </div>
      </>}
      <FormError>{error}</FormError>
    </form>
  </Modal>;
}
