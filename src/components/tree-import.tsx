"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { FileText, FileUp } from "lucide-react";
import { cn } from "cn";
import type { NewTreeFormProps } from "@/components/create-tree-form";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { glanceAtGedcom, type GedcomGlance } from "@/lib/gedcom-glance";
import { confirmGedcomAction, previewGedcomAction } from "@/lib/gedcom-import-actions";
import { gedcomFileProblem, nameAfterGedcomFileChange, type GedcomTreeName } from "@/lib/gedcom-import-input";
import { plural } from "@/lib/plural";

type Preview = Extract<Awaited<ReturnType<typeof previewGedcomAction>>, { ok: true }>;
type Review = Preview & { treeName: string; glance: GedcomGlance };
const fallbackName = "Árbol importado";

function MessageList({ messages, total }: { messages: string[]; total: number }) {
  return <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 [overflow-wrap:anywhere]">
    {messages.map((message, index) => <li key={index}>{message}</li>)}
    {total > messages.length && <li>Y {total - messages.length} más.</li>}
  </ul>;
}

/** Older files are the most common stumble, so they get instructions instead of a parser error. */
function BlockingErrors({ review }: { review: Review }) {
  const { version } = review.glance;
  return <div role="alert" className="rounded-xl bg-destructive-tint p-4 text-sm leading-relaxed">
    {version && !version.startsWith("7") ? <>
      <p className="font-semibold text-destructive">Este archivo usa GEDCOM {version} y Arbora lee la versión 7.0</p>
      <p className="mt-1.5">Abre el árbol en el programa de donde viene, elige exportar otra vez y selecciona «GEDCOM 7.0» o «GEDCOM 7» como formato. Luego vuelve aquí con el archivo nuevo.</p>
    </> : <>
      <p className="font-semibold text-destructive">{review.errorCount === 1 ? "Hay un problema que impide importarlo" : `Hay ${review.errorCount} problemas que impiden importarlo`}</p>
      <MessageList messages={review.errors} total={review.errorCount} />
      <p className="mt-2">Corrígelo en el programa de origen y vuelve a exportar el archivo. No se guardó nada.</p>
    </>}
  </div>;
}

export function TreeImport({ focusRef, onBusyChange, onDirtyChange }: NewTreeFormProps) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState<GedcomTreeName>({ value: "", source: "suggested" });
  const [review, setReview] = useState<Review | null>(null);
  const [phase, setPhase] = useState<"idle" | "reading" | "saving">("idle");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const latest = useRef(0);
  const busy = phase !== "idle";
  const ready = !!review?.token && !review.errors.length;
  const nameError = !name.value.trim() ? "Ponle un nombre al árbol." : "";

  useEffect(() => { onBusyChange(phase === "saving"); }, [phase, onBusyChange]);
  useEffect(() => { onDirtyChange(!!file); }, [file, onDirtyChange]);

  async function choose(next: File | undefined) {
    if (!next || phase === "saving") return;
    const turn = ++latest.current;
    const suggested = nameAfterGedcomFileChange(name, next.name);
    const nextName = { ...suggested, value: suggested.value.trim().slice(0, 120) || fallbackName };
    setFile(next); setName(nextName); setReview(null); setError("");
    const problem = gedcomFileProblem(next);
    if (problem) { setPhase("idle"); return setError(problem); }
    setPhase("reading");
    try {
      const [result, content] = await Promise.all([previewGedcomAction({ name: nextName.value, file: next }), next.text()]);
      if (turn !== latest.current) return;
      if (result.ok) setReview({ ...result, treeName: nextName.value, glance: glanceAtGedcom(content) });
      else setError(result.message);
    } catch { if (turn === latest.current) setError("No se pudo revisar el archivo. Vuelve a elegirlo para intentarlo de nuevo."); }
    finally { if (turn === latest.current) setPhase("idle"); }
  }

  async function save() {
    if (!file || !review?.token || nameError || busy) return;
    const treeName = name.value.trim();
    setPhase("saving"); setError("");
    let sent = false;
    try {
      let { token } = review;
      // The review is signed together with the name, so a renamed tree needs a new one.
      if (treeName !== review.treeName) {
        const again = await previewGedcomAction({ name: treeName, file });
        if (!again.ok || !again.token) { setPhase("idle"); return setError(again.ok ? "El archivo ya no se puede importar. Vuelve a elegirlo." : again.message); }
        token = again.token;
        setReview({ ...review, token, treeName });
      }
      sent = true;
      const result = await confirmGedcomAction({ name: treeName, file, token });
      if (!result.ok) { setPhase("idle"); return setError(result.message); }
      toast(`Importaste «${treeName}» con ${plural(result.counts.people, "persona", "personas")}.`);
      router.push(`/dashboard/trees/${result.treeId}`);
    } catch {
      setPhase("idle");
      setError(sent ? "Se perdió la conexión y no sabemos si el árbol llegó a crearse. Mira en Mis árboles antes de volver a importarlo." : "No se pudo conectar con el servidor. Inténtalo de nuevo.");
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault(); setDragging(false);
    void choose(event.dataTransfer.files[0]);
  }

  return <form noValidate onSubmit={(event) => { event.preventDefault(); void save(); }} className="space-y-5">
    <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
      <input ref={(node) => { focusRef.current = node; }} id="gedcom-file" type="file" accept=".ged" className="peer sr-only" disabled={phase === "saving"}
        aria-describedby="gedcom-help" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ""; }} />
      <label htmlFor="gedcom-file" className={cn("flex cursor-pointer rounded-2xl border border-dashed border-border-strong transition-colors hover:bg-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-60",
        dragging && "border-primary bg-tint", file ? "items-center gap-3 px-4 py-3" : "flex-col items-center gap-1 px-4 py-9 text-center")}>
        {file ? <>
          <FileText aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{file.name}</span>
          <span className="text-sm font-medium text-primary underline decoration-primary/35 underline-offset-4">Cambiar</span>
        </> : <>
          <FileUp aria-hidden="true" className="mb-2 size-6 text-primary" />
          <span className="font-medium">Elige tu archivo .ged</span>
          <span className="text-sm text-muted-foreground pointer-coarse:hidden">o arrástralo hasta aquí</span>
        </>}
      </label>
    </div>
    <p id="gedcom-help" className={file ? "sr-only" : "text-sm text-muted-foreground"}>GEDCOM 7.0, hasta 5 MB y 5.000 personas.</p>

    <div aria-live="polite" className="empty:hidden">
      {phase === "reading" && <p className="animate-pulse text-sm text-muted-foreground">Revisando el archivo…</p>}
      {review && ready && <div>
        <p className="font-heading text-2xl leading-snug font-medium tracking-tight">{plural(review.counts.people, "persona", "personas")}</p>
        <p className="text-sm text-muted-foreground">{[
          review.counts.relations && plural(review.counts.relations, "vínculo familiar", "vínculos familiares"), review.counts.events && plural(review.counts.events, "momento", "momentos"),
        ].filter(Boolean).join(" y ") || "Sin vínculos ni momentos"}</p>
        {review.glance.names.length > 0 && <p className="mt-2 text-sm [overflow-wrap:anywhere]">{review.glance.names.join(", ")}{review.counts.people > review.glance.names.length && ` y ${plural(review.counts.people - review.glance.names.length, "persona", "personas")} más`}.</p>}
      </div>}
    </div>
    {review && review.errors.length > 0 && <BlockingErrors review={review} />}
    {review && ready && review.warnings.length > 0 && <details className="rounded-xl bg-muted px-4 py-3 text-sm">
      <summary className="font-medium">{plural(review.warningCount, "aviso", "avisos")}: algunos datos se omiten o cambian</summary>
      <MessageList messages={review.warnings} total={review.warningCount} />
    </details>}
    {ready && <Field label="Nombre del árbol" error={nameError}>{(field) =>
      <Input {...field} value={name.value} maxLength={120} autoComplete="off" disabled={busy} onChange={(event) => setName({ value: event.target.value, source: "manual" })} />}</Field>}
    <FormError>{error}</FormError>
    {ready && <Button type="submit" size="lg" className="w-full" disabled={busy || !!nameError}>{phase === "saving" ? "Importando…" : `Importar ${plural(review.counts.people, "persona", "personas")}`}</Button>}
  </form>;
}
