"use client";

import { useId, useState } from "react";
import { useWatch } from "react-hook-form";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { HistoricalDateField } from "@/components/historical-date-field";
import { focusSection } from "@/components/person-menu";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, FormError } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { createEventAction, deleteEventAction, updateEventAction } from "@/lib/event-actions";
import { eventLabels, eventSchema, eventTypes } from "@/lib/event-form-schemas";
import { historicalDateValue, type DateQualifier } from "@/lib/historical-date";

type EventType = (typeof eventTypes)[number];
export type Moment = {
  id: string; type: EventType; title: string; description: string | null; place: string | null;
  year: number | null; month: number | null; day: number | null; qualifier: DateQualifier | null;
};
type Props = { treeId: string; personId: string; event?: Moment; /** Birth or death already told: there is only one of each. */ taken: EventType[] };

const suggestedTitle = (type: EventType) => type === "other" ? "" : eventLabels[type];

export function EventForm(props: Props) {
  const [open, setOpen] = useState(false);
  const { event } = props;
  return <>
    {event ? <Button type="button" variant="ghost" size="icon-sm" aria-label={`Editar momento: ${event.title}`} onClick={() => setOpen(true)}
      className="text-muted-foreground transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"><Pencil aria-hidden="true" /></Button>
      : <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}><Plus aria-hidden="true" /> Agregar momento</Button>}
    {open && <Editor {...props} onClose={() => setOpen(false)} />}
  </>;
}

function Editor({ treeId, personId, event, taken, onClose }: Props & { onClose: () => void }) {
  const formId = useId();
  const type = event?.type ?? (taken.includes("birth") ? "other" : "birth");
  const { form: { register, control, setValue, getValues, formState: { isDirty, isSubmitted } }, submit, error, pending, errors } = useActionForm({
    schema: eventSchema,
    defaultValues: {
      treeId, personId, type, title: event?.title ?? suggestedTitle(type), description: event?.description ?? "", place: event?.place ?? "",
      date: event ? historicalDateValue(event.year, event.month, event.day) : "", qualifier: event?.qualifier ?? "exact",
    },
    action: (values) => event ? updateEventAction({ ...values, eventId: event.id }) : createEventAction(values),
    onSuccess: () => { onClose(); focusSection("momentos"); toast(event ? "Momento actualizado." : "Momento agregado."); },
  });
  const canClose = useUnsavedGuard(isDirty);
  const [date, qualifier] = useWatch({ control, name: ["date", "qualifier"] });
  const options = { shouldDirty: true, shouldValidate: isSubmitted };
  const typeField = register("type", {
    onChange: ({ target }) => { // Follow the type only while the title is still ours, never over something typed.
      const title = getValues("title").trim();
      if (!title || eventTypes.some((option) => suggestedTitle(option) === title)) setValue("title", suggestedTitle(target.value as EventType), options);
    },
  });

  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={canClose} size="md" title={event ? "Editar momento" : "Agregar momento"} footer={<>
    {event && <div className="mr-auto"><ConfirmDialog title="¿Eliminar este momento?" confirmLabel="Eliminar momento"
      description={<p className="[overflow-wrap:anywhere]">«{event.title}» desaparecerá de su línea de vida. Esto no se puede deshacer.</p>}
      trigger={<Button type="button" variant="destructive-ghost" disabled={pending} className="-ml-3 px-3"><Trash2 aria-hidden="true" /> Eliminar</Button>}
      action={() => deleteEventAction({ treeId, personId, eventId: event.id })}
      onSuccess={() => { onClose(); focusSection("momentos"); toast("Momento eliminado."); }} /></div>}
    <Button type="button" variant="outline" disabled={pending} onClick={() => { if (canClose()) onClose(); }}>Cancelar</Button>
    <Button type="submit" form={formId} disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
  </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      <div className="grid gap-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <Field label="Qué pasó" error={errors.type?.message}>{(props) => <NativeSelect {...props} disabled={pending} {...typeField}>
          {eventTypes.map((option) => { const used = option !== event?.type && taken.includes(option); return <option key={option} value={option} disabled={used}>{eventLabels[option]}{used && " (ya está)"}</option>; })}</NativeSelect>}</Field>
        <Field label="Título" error={errors.title?.message}>{(props) => <Input {...props} placeholder="La mudanza a Sevilla" disabled={pending} {...register("title")} />}</Field>
      </div>
      <HistoricalDateField legend="Cuándo" value={date} onChange={(value) => setValue("date", value, options)} qualifier={qualifier} onQualifierChange={(value) => setValue("qualifier", value, options)} error={errors.date?.message} disabled={pending} />
      <Field label="Dónde" optional error={errors.place?.message}>{(props) => <Input {...props} disabled={pending} {...register("place")} />}</Field>
      <Field label="Qué se recuerda" optional error={errors.description?.message}>{(props) => <Textarea {...props} rows={4} disabled={pending} {...register("description")} />}</Field>
    </form>
  </Modal>;
}
