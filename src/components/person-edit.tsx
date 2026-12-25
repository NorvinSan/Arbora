"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, PenLine, Trash2 } from "lucide-react";
import { z } from "zod";
import { focusSection } from "@/components/person-menu";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, FormError } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { lifeStatusLabels, whereaboutsLabels, type LifeStatus, type WhereaboutsStatus } from "@/lib/labels";
import { deletePersonAction, updateBiographyAction, updatePersonAction } from "@/lib/tree-actions";
import { updatePersonSchema } from "@/lib/tree-form-schemas";

// Writing a biography neither shows nor sends the names, so an imported one that is too long cannot block it.
const biographyFormSchema = updatePersonSchema.extend({ displayName: z.string(), givenName: z.string(), familyName: z.string() });

type Props = {
  treeId: string;
  person: { id: string; displayName: string; givenName: string | null; familyName: string | null; biography: string | null; lifeStatus: LifeStatus; whereaboutsStatus: WhereaboutsStatus };
  /** What disappears with the person, already in words: "5 momentos", "1 foto…". */
  losses: string[];
};

/** `biography` is the invitation shown while nothing has been written yet. */
export function PersonEdit({ biography = false, ...props }: Props & { biography?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    {biography ? <Button type="button" variant="outline" onClick={() => setOpen(true)}><PenLine aria-hidden="true" /> Escribir su biografía</Button>
      : <Button type="button" variant="ghost" size="lg" onClick={() => setOpen(true)} className="border-on-ink-muted/50 text-base text-on-ink outline-on-ink hover:bg-ink-raised"><Pencil aria-hidden="true" /> Editar</Button>}
    {open && <Editor {...props} biography={biography} onClose={() => setOpen(false)} />}
  </>;
}

function Editor({ treeId, person, losses, biography, onClose }: Props & { biography: boolean; onClose: () => void }) {
  const router = useRouter();
  const formId = useId();
  const story = useRef<HTMLTextAreaElement | null>(null);
  const { form: { register, formState: { isDirty } }, submit, error, pending, errors } = useActionForm({
    schema: biography ? biographyFormSchema : updatePersonSchema,
    defaultValues: { treeId, personId: person.id, displayName: person.displayName, givenName: person.givenName ?? "", familyName: person.familyName ?? "",
      lifeStatus: person.lifeStatus, whereaboutsStatus: person.whereaboutsStatus, biography: person.biography ?? "" },
    action: biography ? updateBiographyAction : updatePersonAction,
    onSuccess: () => { onClose(); focusSection("biografia"); toast("Cambios guardados."); },
  });
  const canClose = useUnsavedGuard(isDirty);
  const biographyField = register("biography");

  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={canClose} size="md" initialFocusRef={biography ? story : undefined}
    title={biography ? "Escribir su biografía" : "Editar persona"} description={person.displayName.length > 60 ? undefined : person.displayName}
    footer={<>
      {!biography && <div className="mr-auto"><ConfirmDialog title={<span className="[overflow-wrap:anywhere]">¿Eliminar a {person.displayName}?</span>} confirmLabel="Eliminar persona"
        trigger={<Button type="button" variant="destructive-ghost" disabled={pending} className="-ml-3 px-3"><Trash2 aria-hidden="true" /> <span>Eliminar<span className="max-sm:hidden"> persona</span></span></Button>}
        description={<><p>Se borra su ficha{losses.length > 0 && `, con ${new Intl.ListFormat("es").format(losses)}`}. Esto no se puede deshacer.</p>
          <p className="mt-2">Sus familiares y las historias en las que aparece se quedan en el árbol.</p></>}
        action={() => deletePersonAction({ treeId, personId: person.id })}
        onSuccess={() => { router.replace(`/dashboard/trees/${treeId}`); toast(`Eliminaste a ${person.displayName}.`); }} /></div>}
      <Button type="button" variant="outline" disabled={pending} onClick={() => { if (canClose()) onClose(); }}>Cancelar</Button>
      <Button type="submit" form={formId} disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
    </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      {!biography && <>
        <Field label="Nombre que se muestra" error={errors.displayName?.message}>{(props) => <Input {...props} maxLength={120} disabled={pending} {...register("displayName")} />}</Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nombres" optional error={errors.givenName?.message}>{(props) => <Input {...props} disabled={pending} {...register("givenName")} />}</Field>
          <Field label="Apellidos" optional error={errors.familyName?.message}>{(props) => <Input {...props} disabled={pending} {...register("familyName")} />}</Field>
          <Field label="¿Vive?" error={errors.lifeStatus?.message}>{(props) => <NativeSelect {...props} disabled={pending} {...register("lifeStatus")}>
            {(["living", "deceased", "unknown"] as const).map((value) => <option key={value} value={value}>{lifeStatusLabels[value]}</option>)}</NativeSelect>}</Field>
          <Field label="Paradero" error={errors.whereaboutsStatus?.message}>{(props) => <NativeSelect {...props} disabled={pending} {...register("whereaboutsStatus")}>
            {(["known", "missing", "unknown"] as const).map((value) => <option key={value} value={value}>{whereaboutsLabels[value]}</option>)}</NativeSelect>}</Field>
        </div>
      </>}
      <Field label="Biografía" optional={!biography} error={errors.biography?.message} hint={biography ? "Cómo era, qué le gustaba, qué se cuenta de esta persona en casa. No hace falta que esté completa." : undefined}>
        {(props) => <Textarea {...props} rows={biography ? 11 : 7} disabled={pending} {...biographyField} ref={(element) => { biographyField.ref(element); story.current = element; }} className="font-heading text-[1.0625rem] sm:text-[1.0625rem]" />}</Field>
    </form>
  </Modal>;
}
