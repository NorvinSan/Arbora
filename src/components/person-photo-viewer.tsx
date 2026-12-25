"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleUserRound, Pencil, Trash2, Unlink, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useWatch } from "react-hook-form";
import { focusSection } from "@/components/person-menu";
import { photoName, photoUrl, type Photo } from "@/components/person-photos";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, FormError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { offline } from "@/lib/action-result";
import { deletePhotoAction, removePhotoAssociationAction, setProfilePhotoAction, updatePhotoAction } from "@/lib/media-actions";
import { photoMetadataSchema } from "@/lib/media-validation";

const onInk = "text-on-ink outline-on-ink hover:bg-ink-raised aria-expanded:bg-ink-raised";
const action = `${onInk} max-md:h-14 max-md:flex-1 max-md:flex-col max-md:gap-1 max-md:px-1 max-md:text-xs`;

export function PersonPhotoViewer({ treeId, person, people, photos, portraitId, currentId, canEdit, profileContext, onChange, onClose }: {
  treeId: string; person: { id: string; displayName: string }; people: PickablePerson[]; photos: Photo[]; portraitId: string | null; currentId: string;
  canEdit: boolean; profileContext: string; onChange: (id: string) => void; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const index = photos.findIndex((photo) => photo.id === currentId);
  const photo = photos[index];
  if (!photo) return null;
  const move = (step: number) => { const next = photos[index + step]; if (next) onChange(next.id); };
  const ids = { treeId, personId: person.id, mediaId: photo.id };

  /** The photo leaves this page: show its neighbour, or go back to the section. */
  function leave() {
    const next = photos[index + 1] ?? photos[index - 1];
    if (next) onChange(next.id); else { onClose(); focusSection("fotos"); }
  }
  async function makePortrait() {
    setBusy(true);
    const result = await setProfilePhotoAction(ids).catch(() => offline);
    setBusy(false);
    toast(result.ok ? "Ahora es su retrato." : result.message, { tone: result.ok ? "success" : "error" });
  }
  async function unlink() {
    setBusy(true);
    const result = await removePhotoAssociationAction(ids).catch(() => offline);
    setBusy(false);
    if (!result.ok) return toast(result.message, { tone: "error" });
    leave();
    // Somebody else may have removed the others meanwhile: then the photo itself is gone.
    if (result.deleted) return toast("La foto se eliminó: ya no aparecía nadie más en ella.");
    toast(`${person.displayName} ya no aparece en esa foto.`, { action: { label: "Deshacer", onClick: async () => {
      const undone = await updatePhotoAction({ treeId, mediaId: photo.id, description: photo.description ?? "", personIds: photo.people.map(({ id }) => id) }).catch(() => offline);
      if (undone.ok && photo.isProfile) await setProfilePhotoAction(ids).catch(() => offline);
      toast(undone.ok ? "La foto está de vuelta." : undone.message, { tone: undone.ok ? "success" : "error" });
    } } });
  }

  return <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Content ref={content} tabIndex={-1} aria-describedby={undefined}
        onOpenAutoFocus={(event) => { event.preventDefault(); content.current?.focus(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); document.getElementById(`foto-${currentId}`)?.focus(); }}
        onKeyDown={(event) => { if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return; if (event.key === "ArrowLeft") move(-1); if (event.key === "ArrowRight") move(1); }}
        className="fixed inset-0 z-50 flex flex-col bg-ink text-on-ink outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0">
        <div className="flex items-center justify-between gap-4 px-3 py-2 sm:px-5">
          <p aria-live="polite" className="px-2 text-sm text-on-ink-muted tabular-nums">{index + 1} de {photos.length}</p>
          <Dialog.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Cerrar" className={onInk}><X aria-hidden="true" className="size-5" /></Button></Dialog.Close>
        </div>
        <div className="relative min-h-0 flex-1 touch-pan-y select-none"
          onTouchStart={(event) => { touch.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }}
          onTouchEnd={(event) => {
            if (!touch.current) return;
            const x = event.changedTouches[0].clientX - touch.current.x, y = event.changedTouches[0].clientY - touch.current.y;
            if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.5) move(x < 0 ? 1 : -1);
          }}>
          <Image key={photo.id} src={photoUrl(treeId, photo.id)} alt={photoName(photo)} fill unoptimized sizes="100vw" draggable={false} className="animate-in object-contain px-2 duration-300 fade-in-0 sm:px-20" />
          {photos.length > 1 && <>
            <Button type="button" variant="ghost" size="icon" aria-label="Foto anterior" disabled={index === 0} onClick={() => move(-1)} className={`${onInk} absolute top-1/2 left-2 size-12 -translate-y-1/2 bg-ink/70 active:-translate-y-1/2 sm:left-4`}><ChevronLeft aria-hidden="true" className="size-6" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Foto siguiente" disabled={index === photos.length - 1} onClick={() => move(1)} className={`${onInk} absolute top-1/2 right-2 size-12 -translate-y-1/2 bg-ink/70 active:-translate-y-1/2 sm:right-4`}><ChevronRight aria-hidden="true" className="size-6" /></Button>
          </>}
        </div>
        <div className="mx-auto w-full max-w-3xl space-y-2 px-5 py-4 text-center">
          <Dialog.Title className={photo.description ? "line-clamp-3 font-heading text-xl leading-snug font-medium [overflow-wrap:anywhere]" : "sr-only"}>{photoName(photo)}</Dialog.Title>
          <p className="line-clamp-3 text-sm text-on-ink-muted">{photo.people.map((item, position) => <span key={item.id}>{position > 0 && ", "}
            {item.id === person.id ? item.displayName : <Link className="text-on-ink underline decoration-on-ink-muted/50 underline-offset-4 outline-on-ink hover:decoration-on-ink" href={`/dashboard/trees/${treeId}/people/${item.id}${profileContext}`}>{item.displayName}</Link>}</span>)}</p>
        </div>
        {/* On phones a row of labelled icons within reach of the thumb; on larger screens it sits in the top bar. */}
        {canEdit && <div className="flex justify-center border-t border-on-ink-muted/20 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:absolute md:top-2.5 md:right-18 md:border-0 md:p-0">
          {photo.id !== portraitId && <Button type="button" variant="ghost" size="sm" className={action} disabled={busy} onClick={() => void makePortrait()}><CircleUserRound aria-hidden="true" /><span>Usar como retrato</span></Button>}
          <Button type="button" variant="ghost" size="sm" className={action} disabled={busy} onClick={() => setEditing(true)}><Pencil aria-hidden="true" /><span>Editar</span></Button>
          {/* Removing the last person would delete the file, so then only "Eliminar" is offered. */}
          {photo.people.length > 1 && <Button type="button" variant="ghost" size="sm" className={action} disabled={busy} onClick={() => void unlink()}><Unlink aria-hidden="true" /><span>No aparece aquí</span></Button>}
          <ConfirmDialog title="¿Eliminar esta foto?" confirmLabel="Eliminar foto"
            description={photo.people.length > 1 ? <p>Se borra de todo el árbol. También dejará de verse en la página de {new Intl.ListFormat("es").format(photo.people.filter(({ id }) => id !== person.id).map(({ displayName }) => displayName))}. Esto no se puede deshacer.</p> : <p>Se borra de todo el árbol. Esto no se puede deshacer.</p>}
            trigger={<Button type="button" variant="ghost" size="sm" className={action} disabled={busy}><Trash2 aria-hidden="true" /><span>Eliminar</span></Button>}
            action={() => deletePhotoAction({ treeId, mediaId: photo.id })} onSuccess={() => { leave(); toast("Foto eliminada."); }} />
        </div>}
        {editing && <PhotoEditor treeId={treeId} photo={photo} people={people} onClose={() => setEditing(false)} onGone={leave} personId={person.id} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function PhotoEditor({ treeId, personId, photo, people, onClose, onGone }: { treeId: string; personId: string; photo: Photo; people: PickablePerson[]; onClose: () => void; onGone: () => void }) {
  const formId = useId();
  const { form: { register, control, setValue, formState: { isDirty, isSubmitted } }, submit, error, pending, errors } = useActionForm({
    schema: photoMetadataSchema,
    defaultValues: { treeId, mediaId: photo.id, description: photo.description ?? "", personIds: photo.people.map(({ id }) => id) },
    action: updatePhotoAction,
    onSuccess: (_, values) => { onClose(); if (!values.personIds.includes(personId)) onGone(); toast("Foto actualizada."); },
  });
  const personIds = useWatch({ control, name: "personIds" });
  const canClose = useUnsavedGuard(isDirty);
  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={canClose} size="md" title="Editar foto" footer={<>
    <Button type="button" variant="outline" disabled={pending} onClick={() => { if (canClose()) onClose(); }}>Cancelar</Button>
    <Button type="submit" form={formId} disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
  </>}>
    <form id={formId} noValidate onSubmit={submit} className="space-y-5">
      <FormError>{error}</FormError>
      <Field label="Qué se ve" optional error={errors.description?.message}>{(props) => <Textarea {...props} rows={2} disabled={pending} {...register("description")} />}</Field>
      <PersonPicker treeId={treeId} people={people} multiple value={personIds} label="Quién aparece" disabled={pending} error={errors.personIds?.message}
        onChange={(ids) => setValue("personIds", ids, { shouldDirty: true, shouldValidate: isSubmitted })} />
    </form>
  </Modal>;
}
