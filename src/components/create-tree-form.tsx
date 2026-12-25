"use client";

import { useEffect, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { createTreeAction } from "@/lib/tree-actions";
import { createTreeSchema } from "@/lib/tree-form-schemas";

export type NewTreeFormProps = {
  focusRef: RefObject<HTMLElement | null>; onBusyChange: (busy: boolean) => void; onDirtyChange: (dirty: boolean) => void;
};

export function CreateTreeForm({ focusRef, onBusyChange, onDirtyChange }: NewTreeFormProps) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const { form, submit, error, errors, pending } = useActionForm({
    schema: createTreeSchema,
    defaultValues: { name: "", description: "" },
    action: createTreeAction,
    onSuccess: ({ id }, { name }) => {
      setLeaving(true);
      toast(`Creaste «${name}».`);
      router.push(`/dashboard/trees/${id}?guide=1`);
    },
  });
  const busy = pending || leaving;
  const { isDirty } = form.formState;
  useEffect(() => { onBusyChange(busy); }, [busy, onBusyChange]);
  useEffect(() => { onDirtyChange(isDirty); }, [isDirty, onDirtyChange]);

  const { ref: nameRef, ...name } = form.register("name");
  return <form noValidate onSubmit={submit} className="space-y-5">
    <Field label="Nombre del árbol" error={errors.name?.message}>{(field) =>
      <Input {...field} {...name} ref={(node) => { nameRef(node); focusRef.current = node; }} autoComplete="off" placeholder="Familia Serrano" />}</Field>
    <Field label="Descripción" optional error={errors.description?.message}>{(field) =>
      <Textarea {...field} rows={3} placeholder="De dónde viene la familia, qué ramas quieres reunir…" {...form.register("description")} />}</Field>
    <FormError>{error}</FormError>
    <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Creando…" : "Crear árbol"}</Button>
  </form>;
}
