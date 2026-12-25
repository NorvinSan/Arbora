"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type Ref, type TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, X } from "lucide-react";
import { useWatch } from "react-hook-form";
import { cn } from "cn";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { PersonPortrait } from "@/components/person-portrait";
import { clearDraft, draftKey, readDraft, writeDraft, type StoryDraft } from "@/components/story-draft";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { createStoryAction, updateStoryAction } from "@/lib/story-actions";
import { STORY_LIMITS, storySchema } from "@/lib/story-form-schemas";

type Props = {
  userId: string; treeId: string; people: PickablePerson[];
  story?: { id: string; title: string; body: string; personIds: string[]; updatedAt: string };
  personIds?: string[]; idea?: { title: string; prompt: string };
};

const nothing = () => () => {};

/** Writes or edits a story. A draft lives in this browser until it is saved or discarded. */
export function StoryEditor(props: Props) {
  // The draft is only known in the browser: start over once there, before anything is typed.
  const inBrowser = useSyncExternalStore(nothing, () => true, () => false);
  return <Editor key={inBrowser ? "browser" : "server"} {...props} inBrowser={inBrowser} />;
}

function Editor({ userId, treeId, people, story, personIds: startingPeople = [], idea, inBrowser }: Props & { inBrowser: boolean }) {
  const router = useRouter();
  const key = draftKey(userId, treeId, story?.id);
  const home = `/dashboard/trees/${treeId}/stories`;
  const [offered, setOffered] = useState<StoryDraft | null>(() => {
    const draft = inBrowser ? readDraft(key) : null;
    return draft && story && draft.title === story.title && draft.body === story.body && draft.personIds.join() === story.personIds.join() ? null : draft;
  });
  const [stored, setStored] = useState<"idle" | "saved" | "failed">("idle");
  const [leaving, setLeaving] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const finished = useRef(false); // Saved or discarded: the draft must not come back.
  const titleInput = useRef<HTMLTextAreaElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const peopleButton = useRef<HTMLButtonElement>(null);
  const peopleId = useId();

  const { form, submit, error, pending, errors } = useActionForm<{ treeId: string; title: string; body: string; personIds: string[] }, { treeId: string; title: string; body: string; personIds: string[] }, { id?: string }>({
    schema: storySchema,
    defaultValues: { treeId, title: story?.title ?? "", body: story?.body ?? "", personIds: story?.personIds ?? startingPeople },
    action: (values) => story ? updateStoryAction({ ...values, storyId: story.id }) : createStoryAction(values),
    onSuccess: ({ id = story?.id }) => {
      finished.current = true;
      clearDraft(key);
      setLeaving(true);
      toast(story ? "Cambios guardados." : "Historia guardada.");
      router.replace(`${home}/${id}`);
    },
  });
  const { control, setValue, clearErrors, formState } = form;
  const [title, body, personIds] = useWatch({ control, name: ["title", "body", "personIds"] });
  const dirty = formState.isDirty;
  const busy = pending || leaving;

  // The latest text, so it can also be kept when the page is hidden or left mid-pause.
  const latest = useRef<(() => boolean) | null>(null);
  useEffect(() => {
    latest.current = dirty && !offered && (title.trim() || body.trim())
      ? () => finished.current || writeDraft(key, { title, body, personIds, savedAt: new Date().toISOString(), basedOn: story?.updatedAt ?? null })
      : null;
  }, [dirty, offered, title, body, personIds, key, story?.updatedAt]);
  useEffect(() => {
    if (offered || stored === "idle" && !dirty) return;
    if (!dirty) return clearDraft(key); // Back to how it was: nothing left to recover.
    const timer = setTimeout(() => {
      if (latest.current) return setStored(latest.current() ? "saved" : "failed");
      clearDraft(key); // Everything was deleted.
      setStored("idle");
    }, 600);
    return () => clearTimeout(timer);
  }, [dirty, offered, stored, title, body, personIds, key]);
  useEffect(() => {
    const keep = () => { latest.current?.(); };
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", keep);
    return () => { window.removeEventListener("pagehide", keep); document.removeEventListener("visibilitychange", keep); keep(); };
  }, []);
  // A stored draft makes leaving safe; without storage, ask first.
  useUnsavedGuard(dirty && stored === "failed" && !busy);

  useEffect(() => { if (inBrowser && !story && !offered) titleInput.current?.focus({ preventScroll: true }); }, [inBrowser, story, offered]);
  const { submitCount } = formState;
  useEffect(() => { // Only after trying to save: go to the first thing missing.
    if (!submitCount) return;
    const { errors } = form.formState;
    if (errors.title) titleInput.current?.focus(); else if (errors.body) bodyInput.current?.focus();
  }, [submitCount, form]);
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); if (!busy) formElement.current?.requestSubmit(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy]);

  const restore = useCallback((draft: StoryDraft) => {
    const known = new Set(people.map((person) => person.id)); // Someone may have left the tree meanwhile.
    form.reset({ treeId, title: draft.title, body: draft.body, personIds: draft.personIds.filter((id) => known.has(id)) }, { keepDefaultValues: true });
    setOffered(null);
    setStored("saved");
    requestAnimationFrame(() => bodyInput.current?.focus());
  }, [form, people, treeId]);

  if (offered) {
    const changed = story && offered.basedOn !== story.updatedAt;
    const when = new Date(offered.savedAt);
    return <section aria-labelledby="draft-title" className="mx-auto max-w-2xl px-4 py-10 sm:py-20">
      <h1 id="draft-title" className="page-title">{story ? "Tienes cambios sin guardar" : "Dejaste una historia a medias"}</h1>
      <p className="mt-3 text-muted-foreground">{Number.isNaN(when.getTime()) ? "Hay un borrador guardado en este dispositivo." : `Borrador guardado en este dispositivo el ${when.toLocaleString("es", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`}</p>
      <blockquote className="mt-8 border-l-2 border-copper pl-5 font-heading [overflow-wrap:anywhere]">
        <p className="text-2xl leading-tight font-medium">{offered.title.trim() || "Sin título"}</p>
        {offered.body.trim() && <p className="mt-2 line-clamp-4 text-lg leading-relaxed text-muted-foreground">{offered.body.trim()}</p>}
      </blockquote>
      {changed && <p className="mt-6 rounded-lg bg-copper-tint px-3 py-2.5 text-sm">La historia cambió después de este borrador. Si lo recuperas y lo guardas, reemplazará la versión actual.</p>}
      <div className="mt-8 flex flex-wrap gap-2">
        <Button type="button" size="lg" onClick={() => restore(offered)}>Seguir con el borrador</Button>
        <Button type="button" size="lg" variant="outline" onClick={() => { clearDraft(key); setOffered(null); toast("Borrador descartado."); }}>{story ? "Descartarlo y editar la versión guardada" : "Descartarlo y empezar otra"}</Button>
      </div>
    </section>;
  }

  const back = story ? `${home}/${story.id}` : home;
  const chosen = personIds.flatMap((id) => people.find((person) => person.id === id) ?? []);
  const setPeople = (ids: string[]) => { setValue("personIds", ids, { shouldDirty: true }); clearErrors("personIds"); };
  const status = busy ? "Guardando…" : stored === "failed" ? "No se puede guardar un borrador aquí. Guarda la historia antes de salir."
    : dirty && stored === "saved" ? "Borrador guardado en este dispositivo" : "";

  return <form ref={formElement} noValidate onSubmit={submit}>
    <div className="sticky top-(--bar) z-30 border-b bg-background">
      <div className="mx-auto flex min-h-14 max-w-3xl items-center gap-3 px-2 sm:px-4">
        <Link href={back} aria-label={story ? "Volver a la historia" : "Volver a las historias"} title="Volver" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-5" /></Link>
        <h1 className={cn("min-w-0 truncate text-sm font-medium", status && "max-sm:sr-only")}>{story ? "Editar historia" : "Nueva historia"}</h1>
        <p role="status" className={cn("min-w-0 flex-1 text-sm leading-tight text-muted-foreground sm:text-right", stored === "failed" && "text-destructive")}>{status}</p>
        <Button type="submit" disabled={busy} className="max-sm:mr-2">{busy ? "Guardando…" : "Guardar"}</Button>
      </div>
    </div>

    <div className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:pt-14">
      <FormError>{error}</FormError>
      <GrowingText ref={titleInput} aria-label="Título" value={title} disabled={busy} error={errors.title?.message} limit={STORY_LIMITS.title}
        placeholder={idea?.title ?? "Título"} className="page-title"
        onChange={(event) => { setValue("title", event.target.value.replace(/\s*\n\s*/g, " "), { shouldDirty: true }); clearErrors("title"); }}
        onKeyDown={(event: KeyboardEvent) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); bodyInput.current?.focus(); } }} />
      <GrowingText ref={bodyInput} aria-label="Historia" value={body} disabled={busy} error={errors.body?.message} limit={STORY_LIMITS.body}
        placeholder={idea?.prompt ?? "Escríbela como se la contarías a alguien de la familia…"} className="min-h-[45dvh] font-heading text-[1.1875rem] leading-[1.75]" wrapperClassName="mt-6"
        onChange={(event) => { setValue("body", event.target.value, { shouldDirty: true }); clearErrors("body"); }} />

      <section aria-labelledby={peopleId} className="mt-10 border-t pt-6">
        <h2 id={peopleId} className="text-sm font-medium">¿Quiénes aparecen en esta historia?</h2>
        {chosen.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">
          {chosen.map((person) => <li key={person.id} className="flex max-w-full min-w-0 items-center gap-2 rounded-full border bg-surface py-1 pr-1 pl-1 text-sm font-medium">
            <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-9" /><span className="truncate">{person.displayName}</span>
            <button type="button" disabled={busy} aria-label={`Quitar a ${person.displayName}`} onClick={() => { setPeople(personIds.filter((id) => id !== person.id)); peopleButton.current?.focus(); }}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><X aria-hidden="true" className="size-4" /></button>
          </li>)}
        </ul>}
        {people.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Cuando haya personas en el árbol podrás elegirlas aquí.</p> : <>
          <Button ref={peopleButton} type="button" variant="outline" className="mt-3" disabled={busy} aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{choosing ? "Listo" : <><Plus aria-hidden="true" />{chosen.length ? "Agregar a alguien más" : "Elegir personas"}</>}</Button>
          {choosing && <div className="mt-4"><PersonPicker multiple treeId={treeId} people={people} value={personIds} onChange={setPeople} label="Personas" disabled={busy} /></div>}
        </>}
        {errors.personIds && <p role="alert" className="mt-2 text-sm text-destructive">{errors.personIds.message}</p>}
      </section>

      {dirty && !busy && <div className="mt-10 border-t pt-4"><ConfirmDialog trigger={<Button type="button" variant="destructive-ghost" className="-ml-4">{story ? "Descartar cambios" : "Descartar borrador"}</Button>}
        title={story ? "¿Descartar los cambios?" : "¿Descartar este borrador?"} confirmLabel="Descartar" pendingLabel="Descartando…"
        description={story ? "La historia quedará como estaba la última vez que se guardó." : "Se borrará lo que has escrito. No se puede deshacer."}
        action={async () => ({ ok: true })}
        onSuccess={() => { finished.current = true; clearDraft(key); setLeaving(true); toast(story ? "Cambios descartados." : "Borrador descartado."); router.replace(back); }} /></div>}
    </div>
  </form>;
}

/** A borderless textarea as tall as its text: an invisible copy underneath sets the height, so the page never jumps. */
function GrowingText({ ref, value, error, limit, className, wrapperClassName, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>; value: string; error?: string; limit: number; wrapperClassName?: string;
}) {
  const id = useId();
  const left = limit - value.trim().length;
  const near = left <= Math.max(20, limit * 0.1);
  return <div className={wrapperClassName}>
    <div className="grid [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:min-w-0 [&>*]:[overflow-wrap:anywhere] [&>*]:whitespace-pre-wrap">
      <div aria-hidden="true" className={cn("invisible", className)}>{(value || props.placeholder) + " "}</div>
      <textarea ref={ref} value={value} rows={1} aria-invalid={!!error} aria-describedby={error || near ? id : undefined}
        className={cn("w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground/85 disabled:opacity-60", className)} {...props} />
    </div>
    {(error || near) && <p id={id} className="mt-2 text-sm">
      {error && <span role="alert" className="mr-3 text-destructive">{error}</span>}
      {near && <span className={left < 0 ? "text-destructive" : "text-muted-foreground"}>{left < 0 ? `Sobran ${(-left).toLocaleString("es")} caracteres` : `Quedan ${left.toLocaleString("es")} caracteres`}</span>}
    </p>}
  </div>;
}
