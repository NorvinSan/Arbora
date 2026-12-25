"use client";

import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { plural } from "@/lib/plural";
import { deleteTreeAction, updateTreeAction } from "@/lib/tree-actions";
import type { TreeContents } from "@/lib/tree-contents";
import { updateTreeSchema } from "@/lib/tree-form-schemas";

export function TreeDetailsForm({ treeId, name, description }: { treeId: string; name: string; description: string }) {
  const { form, submit, error, errors, pending } = useActionForm({
    schema: updateTreeSchema,
    defaultValues: { treeId, name, description },
    action: updateTreeAction,
    onSuccess: (_, values, { reset }) => { reset(values); toast("Guardaste los datos del árbol."); },
  });
  const { isDirty } = form.formState;
  useUnsavedGuard(isDirty);
  return <form noValidate onSubmit={submit} className="space-y-5">
    <Field label="Nombre" error={errors.name?.message}>{(field) => <Input {...field} autoComplete="off" {...form.register("name")} />}</Field>
    <Field label="Descripción" optional error={errors.description?.message}>{(field) => <Textarea {...field} rows={4} {...form.register("description")} />}</Field>
    <FormError>{error}</FormError>
    <Button type="submit" disabled={pending || !isDirty}>{pending ? "Guardando…" : "Guardar cambios"}</Button>
  </form>;
}

export function DeleteTree({ treeId, name, contents }: { treeId: string; name: string; contents: TreeContents }) {
  const router = useRouter();
  const lost = [
    contents.people && plural(contents.people, "persona", "personas"),
    contents.photos && plural(contents.photos, "foto", "fotos"),
    contents.documents && plural(contents.documents, "documento", "documentos"),
    contents.stories && plural(contents.stories, "historia", "historias"),
  ].filter((item) => typeof item === "string");
  return <ConfirmDialog
    trigger={<Button type="button" variant="destructive-ghost" className="border-destructive/40">Eliminar árbol…</Button>}
    title="Eliminar este árbol"
    confirmText={name}
    confirmLabel="Eliminar para siempre" action={() => deleteTreeAction({ treeId })}
    description={<div className="space-y-3 [overflow-wrap:anywhere]">
      <p>{lost.length ? <>Se borrará «{name}» con todo lo que contiene: <strong className="font-semibold text-foreground">{new Intl.ListFormat("es", { type: "conjunction" }).format(lost)}</strong>.</> : <>Se borrará «{name}», que todavía está vacío.</>} No se puede deshacer.</p>
      {contents.people > 0 && <p>Si quieres conservar una copia, cierra esta ventana y descarga antes el archivo GEDCOM. Recuerda que no incluye fotos, documentos ni historias.</p>}
    </div>}
    onSuccess={() => { toast(`Eliminaste «${name}».`); router.replace("/dashboard"); }}
  />;
}
