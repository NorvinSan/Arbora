"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, type RefObject } from "react";
import { useWatch } from "react-hook-form";
import type { z } from "zod";
import { HistoricalDateField } from "@/components/historical-date-field";
import { Choices } from "@/components/people-choices";
import { PersonPortrait } from "@/components/person-portrait";
import { TreeDetails, TreePersonDetails } from "@/components/tree-person-details";
import { lineage, type Families, type RelativeKind } from "@/components/tree-family";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import type { FamilyPerson } from "@/lib/family-graph";
import { foldText, searchableName } from "@/lib/fold-text";
import { partnershipKindLabels, personSummary, relationTypeLabels } from "@/lib/labels";
import { addRelativeSchema } from "@/lib/tree-form-schemas";
import { addRelativeAction } from "@/lib/tree-relative-actions";

export type AddedRelative = { id: string; values: z.output<typeof addRelativeSchema> };
export const relativeLabels: Record<RelativeKind, string> = { parent: "madre o padre", partner: "pareja", child: "hijo o hija" };

const choices = <T extends string>(labels: Record<T, string>, order: T[]) => order.map((value) => ({ value, label: labels[value] }));

export function TreeRelativeEditor({ treeId, anchor, relationship, families, mayLeave, onClose, onSaved }: {
  treeId: string; anchor: FamilyPerson; relationship: RelativeKind; families: Families; mayLeave: RefObject<(() => boolean) | null>; onClose: () => void; onSaved: (added: AddedRelative) => void;
}) {
  const formId = useId();
  const nameInput = useRef<HTMLInputElement | null>(null), chosenCard = useRef<HTMLDivElement>(null);
  const own = families.of(anchor.id);
  const { form, submit, error, pending, errors } = useActionForm({
    schema: addRelativeSchema,
    defaultValues: {
      treeId, anchorId: anchor.id, relationship, personMode: "new", existingId: "",
      person: { displayName: "", givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown" },
      relationType: "biological", kind: "partnership", startDate: "", startQualifier: "exact", endDate: "", endQualifier: "exact",
      otherParentId: relationship === "child" && own.partners.length === 1 ? own.partners[0].person.id : "",
    },
    action: addRelativeAction,
    onSuccess: ({ id }, values) => onSaved({ id, values }),
  });
  const { control, register, setValue, formState } = form;
  const [name, existingId, otherParentId, relationType, kind, startDate, startQualifier, endDate, endQualifier] = useWatch({
    control, name: ["person.displayName", "existingId", "otherParentId", "relationType", "kind", "startDate", "startQualifier", "endDate", "endQualifier"],
  });
  const mayClose = useUnsavedGuard(formState.isDirty && !pending);
  // Lets the browser's Back button ask the same question as "Cancelar".
  useImperativeHandle(mayLeave, () => () => !pending && mayClose(), [mayClose, pending]);
  const chosen = existingId ? families.people.get(existingId) : undefined;
  useEffect(() => { if (chosen) chosenCard.current?.querySelector("button")?.focus(); }, [chosen]);

  // Only people who could really take this place: nobody already linked, nobody who would become their own ancestor.
  const candidates = useMemo(() => {
    const taken = lineage(families, anchor.id, relationship === "parent" ? "children" : "parents");
    if (relationship === "partner") taken.clear();
    taken.add(anchor.id);
    for (const { person } of families.of(anchor.id)[relationship === "parent" ? "parents" : relationship === "child" ? "children" : "partners"]) taken.add(person.id);
    return [...families.people.values()].filter((person) => !taken.has(person.id)).map((person) => ({ person, words: searchableName(person).split(/\s+/) }));
  }, [families, anchor.id, relationship]);
  const typed = foldText(name ?? "").split(/\s+/).filter(Boolean);
  const matches = typed.join("").length < 2 ? [] : candidates.filter(({ words }) => typed.every((part) => words.some((word) => word.startsWith(part)))).slice(0, 4);

  const options = { shouldDirty: true, shouldValidate: formState.isSubmitted };
  function choose(person: FamilyPerson | null) {
    setValue("personMode", person ? "existing" : "new", { shouldDirty: true });
    setValue("existingId", person?.id ?? "", { shouldDirty: true });
    if (person) form.clearErrors("person"); else requestAnimationFrame(() => nameInput.current?.focus());
  }
  const { ref: registerName, ...nameField } = register("person.displayName");
  const label = relativeLabels[relationship];

  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={mayClose} initialFocusRef={nameInput}
    title={`Agregar ${label}`} description={<span className="line-clamp-2 [overflow-wrap:anywhere]">de {anchor.displayName}</span>}
    footer={<>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => { if (mayClose()) onClose(); }}>Cancelar</Button>
      <Button type="submit" form={formId} disabled={pending}>{pending ? "Agregando…" : `Agregar ${label}`}</Button>
    </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-6">
      {chosen ? <div ref={chosenCard} className="flex items-center gap-3 rounded-xl border border-primary bg-tint p-3">
        <PersonRow treeId={treeId} person={chosen} />
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => choose(null)}>Cambiar</Button>
      </div> : <div className="space-y-3">
        <Field label="Nombre" error={errors.person?.displayName?.message}>
          {(field) => <Input {...field} {...nameField} ref={(element) => { registerName(element); nameInput.current = element; }} maxLength={120} autoComplete="off" autoCapitalize="words" placeholder="Como la conoce la familia" disabled={pending} />}
        </Field>
        <div aria-live="polite">{matches.length > 0 && <div className="space-y-1.5">
          <p className="text-sm text-muted-foreground">¿Es alguna de estas personas?</p>
          <ul className="-mx-2">{matches.map(({ person }) => <li key={person.id}>
            <button type="button" disabled={pending} onClick={() => choose(person)} className="flex min-h-13 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-tint"><PersonRow treeId={treeId} person={person} /></button>
          </li>)}</ul>
        </div>}</div>
      </div>}

      {relationship === "child" && own.partners.length > 0 && <Choices legend="¿Quién es la otra madre o padre?" value={otherParentId ?? ""} disabled={pending} onChange={(value) => setValue("otherParentId", value, options)}
        options={[...own.partners.map(({ person }) => ({ value: person.id, label: <span className="flex min-w-0 items-center gap-2 py-1"><PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-7" /><span className="truncate">{person.displayName}</span></span> })), { value: "", label: "Otra persona o no lo sé" }]} />}
      {relationship === "partner"
        ? <Choices legend="Tipo de relación" value={kind} disabled={pending} onChange={(value) => setValue("kind", value, options)} options={choices(partnershipKindLabels, ["partnership", "union", "marriage"])} />
        : <Choices legend="Vínculo" value={relationType} disabled={pending} onChange={(value) => setValue("relationType", value, options)} options={choices(relationTypeLabels, ["biological", "adoptive", "other"])} />}

      {relationship === "partner" && <TreeDetails label="Agregar fechas" invalid={!!errors.startDate || !!errors.endDate}>
        <HistoricalDateField legend="Desde" optional={false} value={startDate} onChange={(value) => setValue("startDate", value, options)} qualifier={startQualifier} onQualifierChange={(value) => setValue("startQualifier", value, options)} error={errors.startDate?.message} disabled={pending} />
        <HistoricalDateField legend="Hasta" optional={false} value={endDate} onChange={(value) => setValue("endDate", value, options)} qualifier={endQualifier} onQualifierChange={(value) => setValue("endQualifier", value, options)} error={errors.endDate?.message} disabled={pending} />
      </TreeDetails>}
      {!chosen && <TreePersonDetails disabled={pending} fields={{
        givenName: register("person.givenName"), familyName: register("person.familyName"), lifeStatus: register("person.lifeStatus"), whereaboutsStatus: register("person.whereaboutsStatus"),
      }} />}
      <FormError>{error}</FormError>
    </form>
  </Modal>;
}

function PersonRow({ treeId, person }: { treeId: string; person: FamilyPerson }) {
  return <><PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-10" />
    <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm leading-tight font-medium [overflow-wrap:anywhere]">{person.displayName}</span><span className="block truncate text-sm text-muted-foreground">{personSummary(person)}</span></span></>;
}
