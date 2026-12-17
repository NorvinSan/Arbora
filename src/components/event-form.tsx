"use client";

import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createEventAction, updateEventAction, deleteEventAction } from "@/lib/event-actions";
import { eventLabels, eventSchema, eventTypes } from "@/lib/event-form-schemas";

type Event = {
  id: string; type: (typeof eventTypes)[number]; title: string; description: string | null;
  place: string | null; year: number | null; month: number | null; day: number | null;
  qualifier: "exact" | "approximate" | "before" | "after" | null;
};

type Props = { treeId: string; personId: string; event?: Event };

export function EventForm(props: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState("");
  const { event } = props;
  const id = `editor-${event?.id ?? "new"}`;
  function close(message = "") {
    setEditing(false);
    setSuccess(message);
    trigger.current?.focus();
  }

  return <>
    <button type="button" ref={trigger} aria-expanded={editing} aria-controls={id}
      aria-label={event ? `Editar acontecimiento: ${event.title}` : "Agregar acontecimiento"}
      className={event ? "atlas-edit" : "atlas-action"}
      onClick={() => {
        if (editing) { document.getElementById(id)?.focus(); return; }
        setSuccess(""); setEditing(true);
      }}>
      {event ? "Editar" : "+ Agregar acontecimiento"}
    </button>
    {success && <p className="mt-2 text-sm text-emerald-800" role="status">{success}</p>}
    <div id={id} hidden={!editing} tabIndex={-1} className="mt-3 rounded-2xl border bg-white p-4 sm:p-6">
      {editing && <Editor {...props} close={close} />}
    </div>
  </>;
}

function Editor({ treeId, personId, event, close }: Props & { close: (message?: string) => void }) {
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof eventSchema>, unknown, z.output<typeof eventSchema>>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      treeId, personId, type: event?.type ?? "other", title: event?.title ?? "",
      description: event?.description ?? "", place: event?.place ?? "",
      date: event?.year ? [String(event.year).padStart(4, "0"), event.month && String(event.month).padStart(2, "0"), event.day && String(event.day).padStart(2, "0")].filter(Boolean).join("-") : "",
      qualifier: event?.qualifier ?? "exact",
    },
  });
  const submit = handleSubmit(async (values) => {
    setMessage("");
    try {
      const result = event ? await updateEventAction({ ...values, eventId: event.id }) : await createEventAction(values);
      if (!result.ok) return setMessage(result.message);
      close(event ? "Acontecimiento actualizado." : "Acontecimiento registrado.");
    } catch { setMessage("No se pudo conectar con el servidor. Inténtalo de nuevo."); }
  });
  const remove = async () => {
    setMessage("");
    setIsDeleting(true);
    try {
      const result = await deleteEventAction({ treeId, personId, eventId: event!.id });
      if (!result.ok) return setMessage(result.message);
    } catch { setMessage("No se pudo eliminar el acontecimiento. Inténtalo de nuevo."); }
    finally { setIsDeleting(false); }
  };

  return <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    <input type="hidden" {...register("treeId")} /><input type="hidden" {...register("personId")} />
    <div className="space-y-2"><Label htmlFor={`event-type-${event?.id ?? "new"}`}>Tipo</Label>
      <select id={`event-type-${event?.id ?? "new"}`} className="field-select" disabled={isSubmitting} aria-invalid={!!errors.type} {...register("type")}>
        {eventTypes.map((type) => <option key={type} value={type}>{eventLabels[type]}</option>)}
      </select>{errors.type && <p role="alert" className="text-sm text-red-700">{errors.type.message}</p>}
    </div>
    <div className="space-y-2"><Label htmlFor={`event-title-${event?.id ?? "new"}`}>Título</Label>
      <Input autoFocus id={`event-title-${event?.id ?? "new"}`} disabled={isSubmitting} aria-invalid={!!errors.title} {...register("title")} />
      {errors.title && <p role="alert" className="text-sm text-red-700">{errors.title.message}</p>}
    </div>
    <div className="space-y-2"><Label htmlFor={`event-date-${event?.id ?? "new"}`}>Fecha (opcional)</Label>
      <Input id={`event-date-${event?.id ?? "new"}`} placeholder="AAAA, AAAA-MM o AAAA-MM-DD" inputMode="numeric" disabled={isSubmitting} aria-invalid={!!errors.date} {...register("date")} />
      {errors.date && <p role="alert" className="text-sm text-red-700">{errors.date.message}</p>}
    </div>
    <div className="space-y-2"><Label htmlFor={`event-qualifier-${event?.id ?? "new"}`}>Precisión de la fecha</Label>
      <select id={`event-qualifier-${event?.id ?? "new"}`} className="field-select" disabled={isSubmitting} {...register("qualifier")}>
        <option value="exact">Exacta según los datos disponibles</option><option value="approximate">Aproximada</option>
        <option value="before">Antes de</option><option value="after">Después de</option>
      </select>
    </div>
    <div className="space-y-2 sm:col-span-2"><Label htmlFor={`event-place-${event?.id ?? "new"}`}>Lugar (opcional)</Label>
      <Input id={`event-place-${event?.id ?? "new"}`} disabled={isSubmitting} aria-invalid={!!errors.place} {...register("place")} />
      {errors.place && <p role="alert" className="text-sm text-red-700">{errors.place.message}</p>}
    </div>
    <div className="space-y-2 sm:col-span-2"><Label htmlFor={`event-description-${event?.id ?? "new"}`}>Descripción (opcional)</Label>
      <textarea id={`event-description-${event?.id ?? "new"}`} rows={3} className="field-textarea" disabled={isSubmitting} aria-invalid={!!errors.description} {...register("description")} />
      {errors.description && <p role="alert" className="text-sm text-red-700">{errors.description.message}</p>}
    </div>
    <div className="space-y-3 sm:col-span-2">
      {message && <p role="alert" className="form-error">{message}</p>}

      <div className="flex flex-wrap gap-3"><Button disabled={isSubmitting || isDeleting} type="submit">{isSubmitting ? "Guardando…" : event ? "Guardar cambios" : "Agregar acontecimiento"}</Button>
        <Button type="button" variant="outline" disabled={isSubmitting || isDeleting} onClick={() => close()}>Cancelar edición</Button>
        {event && !confirmDelete && <Button disabled={isSubmitting} type="button" variant="outline" onClick={() => setConfirmDelete(true)}>Eliminar</Button>}
      </div>
      {confirmDelete && <div className="rounded-xl border border-red-200 p-4 text-sm"><p className="mb-3">¿Eliminar este acontecimiento? Esta acción no se puede deshacer.</p>
        <div className="flex flex-wrap gap-3"><Button type="button" variant="destructive" disabled={isSubmitting || isDeleting} onClick={() => void remove()}>{isDeleting ? "Eliminando…" : "Confirmar eliminación"}</Button><Button type="button" variant="outline" disabled={isSubmitting || isDeleting} onClick={() => setConfirmDelete(false)}>Cancelar</Button></div>
      </div>}
    </div>
  </form>;
}
