"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { Download, ExternalLink, FilePlus2, FileText, Pencil, Trash2 } from "lucide-react";
import { HistoricalDateField } from "@/components/historical-date-field";
import { EmptyState, SectionHeader } from "@/components/page-parts";
import { focusSection } from "@/components/person-menu";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, FormError } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import type { ActionResult } from "@/lib/action-result";
import { formatLongDate } from "@/lib/historical-date";
import { deleteDocumentAction, updateDocumentAction } from "@/lib/media-actions";
import { documentMetadataSchema, documentTypeLabels, documentTypes, MAX_DOCUMENT_SIZE } from "@/lib/media-validation";
import type { getPersonDocuments } from "@/lib/person-media";

type Document = Awaited<ReturnType<typeof getPersonDocuments>>[number];
type Person = { id: string; displayName: string };
const detailsSchema = documentMetadataSchema.omit({ treeId: true, mediaId: true });

const documentTitle = (document: Document) => document.title || document.fileName;
function documentSummary(document: Document) {
  const [year, month, day] = document.historicalDate?.split("-").map(Number) ?? [];
  return [documentTypeLabels[document.documentType as keyof typeof documentTypeLabels] ?? "Documento", year && formatLongDate(year, month, day, null)].filter(Boolean).join(" · ");
}

export function PersonDocuments({ treeId, person, documents, people, canEdit, profileContext }: {
  treeId: string; person: Person; documents: Document[]; people: PickablePerson[]; canEdit: boolean; profileContext: string;
}) {
  const [viewing, setViewing] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const url = (id: string) => `/api/trees/${treeId}/media/${id}`;
  const viewed = documents.find(({ id }) => id === viewing);
  const edited = documents.find(({ id }) => id === editing);
  const add = <Button type="button" variant="outline" size="sm" onClick={() => setEditing("new")}><FilePlus2 aria-hidden="true" /> Agregar documento</Button>;

  return <section id="documentos" tabIndex={-1} aria-labelledby="documentos-titulo" className="scroll-mt-14 space-y-4 outline-none">
    <SectionHeader id="documentos-titulo" title="Documentos" action={documents.length > 0 && canEdit && add} />
    {documents.length === 0 ? <EmptyState inline action={add}>Partidas, cartas, registros: guarda aquí sus PDF.</EmptyState>
      : <ul className="divide-y border-y">{documents.map((document) => {
        const others = document.people.filter(({ id }) => id !== person.id).map(({ displayName }) => displayName);
        return <li key={document.id} className="flex items-center gap-1">
          <button type="button" onClick={() => setViewing(document.id)} className="group flex min-w-0 flex-1 items-start gap-4 py-4 text-left">
            <FileText aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-6 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
            <span className="min-w-0"><span className="line-clamp-2 font-medium decoration-primary/35 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{documentTitle(document)}</span>
              <span className="line-clamp-2 text-sm text-muted-foreground">{documentSummary(document)}{others.length > 0 && ` · Con ${new Intl.ListFormat("es").format(others)}`}</span></span>
          </button>
          <Button asChild variant="ghost" size="icon-sm" className="text-muted-foreground"><a href={`${url(document.id)}?download=1`} aria-label={`Descargar ${documentTitle(document)}`}><Download aria-hidden="true" /></a></Button>
          {canEdit && <Button type="button" variant="ghost" size="icon-sm" className="-mr-2 text-muted-foreground" aria-label={`Editar ${documentTitle(document)}`} onClick={() => setEditing(document.id)}><Pencil aria-hidden="true" /></Button>}
        </li>;
      })}</ul>}
    {viewed && <Modal open onOpenChange={() => setViewing(null)} size="lg" title={<span className="[overflow-wrap:anywhere]">{documentTitle(viewed)}</span>} description={documentSummary(viewed)} footer={<>
      <Button asChild variant="outline"><a href={`${url(viewed.id)}?download=1`}><Download aria-hidden="true" /> Descargar</a></Button>
      <Button asChild><a href={url(viewed.id)} target="_blank" rel="noopener"><ExternalLink aria-hidden="true" /> Abrir PDF</a></Button>
    </>}>
      <div className="space-y-4">
        {viewed.description && <p className="max-w-prose whitespace-pre-wrap">{viewed.description}</p>}
        <p className="text-sm text-muted-foreground">De {viewed.people.map((item, index) => <span key={item.id}>{index > 0 && ", "}{item.id === person.id ? item.displayName : <Link className="text-link" href={`/dashboard/trees/${treeId}/people/${item.id}${profileContext}`}>{item.displayName}</Link>}</span>)}</p>
        {/* Phones cannot show a PDF inside a page; there "Abrir PDF" is the way in. */}
        <iframe title={`Documento: ${documentTitle(viewed)}`} src={url(viewed.id)} className="h-[55dvh] w-full rounded-xl border max-sm:hidden pointer-coarse:hidden" />
      </div>
    </Modal>}
    {(editing === "new" || edited) && <DocumentForm treeId={treeId} person={person} people={people} document={edited} onClose={() => setEditing(null)} />}
  </section>;
}

function DocumentForm({ treeId, person, people, document, onClose }: { treeId: string; person: Person; people: PickablePerson[]; document?: Document; onClose: () => void }) {
  const router = useRouter();
  const formId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const { form: { register, control, setValue, getValues, formState: { isDirty, isSubmitted } }, submit, error, pending, errors } = useActionForm({
    schema: detailsSchema,
    defaultValues: {
      title: document?.title ?? "", description: document?.description ?? "", documentType: (document?.documentType ?? "record") as (typeof documentTypes)[number],
      historicalDate: document?.historicalDate ?? "", personIds: document?.people.map(({ id }) => id) ?? [person.id],
    },
    action: async (values): Promise<ActionResult> => {
      if (document) return updateDocumentAction({ ...values, treeId, mediaId: document.id });
      const form = new FormData();
      form.set("kind", "document"); form.set("file", file!);
      form.set("title", values.title); form.set("description", values.description); form.set("documentType", values.documentType); form.set("historicalDate", values.historicalDate);
      values.personIds.forEach((id) => form.append("personId", id));
      const response = await fetch(`/api/trees/${treeId}/media`, { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return { ok: false, message: result.message ?? "No se pudo subir el documento. Inténtalo de nuevo." };
      router.refresh();
      return { ok: true };
    },
    onSuccess: () => { onClose(); focusSection("documentos"); toast(document ? "Documento actualizado." : "Documento agregado."); },
  });
  const [historicalDate, personIds] = useWatch({ control, name: ["historicalDate", "personIds"] });
  const canClose = useUnsavedGuard(isDirty || !!file);
  const options = { shouldDirty: true, shouldValidate: isSubmitted };

  function choose(chosen?: File) {
    if (!chosen) return;
    if (chosen.type !== "application/pdf") return setFileError("Ese archivo no es un PDF.");
    if (chosen.size > MAX_DOCUMENT_SIZE) return setFileError("El PDF pesa más de 20 MB.");
    setFile(chosen); setFileError("");
    if (!getValues("title").trim()) {
      const name = chosen.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 200);
      setValue("title", name.charAt(0).toLocaleUpperCase("es") + name.slice(1), options);
    }
  }

  return <Modal open onOpenChange={onClose} busy={pending} onRequestClose={canClose} size="md" title={document ? "Editar documento" : "Agregar documento"} footer={<>
    {document && <div className="mr-auto"><ConfirmDialog title="¿Eliminar este documento?" confirmLabel="Eliminar documento"
      description={<p className="[overflow-wrap:anywhere]">«{documentTitle(document)}» se borra de todo el árbol{document.people.length > 1 && ", también de la página de las demás personas"}. Esto no se puede deshacer.</p>}
      trigger={<Button type="button" variant="destructive-ghost" disabled={pending} className="-ml-3 px-3"><Trash2 aria-hidden="true" /> Eliminar</Button>}
      action={() => deleteDocumentAction({ treeId, mediaId: document.id })} onSuccess={() => { onClose(); focusSection("documentos"); toast("Documento eliminado."); }} /></div>}
    <Button type="button" variant="outline" disabled={pending} onClick={() => { if (canClose()) onClose(); }}>Cancelar</Button>
    <Button type="submit" form={formId} disabled={pending}>{pending ? (document ? "Guardando…" : "Subiendo…") : document ? "Guardar" : "Subir documento"}</Button>
  </>}>
    <form id={formId} noValidate className="space-y-5" onSubmit={(event) => {
      if (!document && !file) setFileError("Elige un PDF.");
      if (!document && !file) return event.preventDefault();
      void submit(event);
    }}>
      <FormError>{error}</FormError>
      {!document && <div>
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border-strong/60 p-3 transition-colors has-[button:hover]:border-border-strong"
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!pending) choose(event.dataTransfer.files[0]); }}>
          <Button type="button" variant="outline" disabled={pending} aria-describedby={`${formId}-file`} onClick={() => picker.current?.click()}>{file ? "Cambiar PDF" : "Elegir PDF"}</Button>
          <span className="min-w-0 truncate text-sm text-muted-foreground">{file ? file.name : "Hasta 20 MB"}</span>
        </div>
        <input ref={picker} type="file" accept="application/pdf" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
        <p id={`${formId}-file`} role="alert" className="mt-1.5 text-sm text-destructive empty:hidden">{fileError}</p>
      </div>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Título" error={errors.title?.message}>{(props) => <Input {...props} disabled={pending} {...register("title")} />}</Field>
        <Field label="Qué es" error={errors.documentType?.message}>{(props) => <NativeSelect {...props} disabled={pending} {...register("documentType")}>
          {documentTypes.map((type) => <option key={type} value={type}>{documentTypeLabels[type]}</option>)}</NativeSelect>}</Field>
      </div>
      <HistoricalDateField legend="Fecha del documento" value={historicalDate} onChange={(value) => setValue("historicalDate", value, options)} error={errors.historicalDate?.message} disabled={pending} />
      <Field label="Descripción" optional error={errors.description?.message}>{(props) => <Textarea {...props} rows={2} disabled={pending} {...register("description")} />}</Field>
      <PersonPicker treeId={treeId} people={people} multiple value={personIds} label="De quién es" disabled={pending} error={errors.personIds?.message} onChange={(ids) => setValue("personIds", ids, options)} />
    </form>
  </Modal>;
}
