"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, LoaderCircle, Plus, X } from "lucide-react";
import { cn } from "cn";
import { focusSection } from "@/components/person-menu";
import { PersonPicker, type PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { MAX_PHOTO_SIZE } from "@/lib/media-validation";

type Item = { key: number; file: File; url: string; caption: string; state: "ready" | "sending" | "done" | "failed"; message?: string };
const types = ["image/jpeg", "image/png", "image/webp"];
let nextKey = 1;

/** Splits what was chosen into photos we can take and a sentence about the rest. */
function sort(files: File[]) {
  const wrongType = files.filter((file) => !types.includes(file.type));
  const tooBig = files.filter((file) => types.includes(file.type) && file.size > MAX_PHOTO_SIZE);
  const names = (list: File[]) => new Intl.ListFormat("es").format(list.map((file) => `«${file.name}»`));
  const problems = [
    wrongType.length && `${names(wrongType)}: solo se admiten fotos JPEG, PNG o WebP.`,
    tooBig.length && `${names(tooBig)}: el máximo es 10 MB por foto.`,
  ].filter(Boolean).join(" ");
  const items = files.filter((file) => types.includes(file.type) && file.size <= MAX_PHOTO_SIZE)
    .map((file): Item => ({ key: nextKey++, file, url: URL.createObjectURL(file), caption: "", state: "ready" }));
  return { items, problems };
}

export function PersonPhotoUpload({ treeId, person, people, initialFiles, onClose }: {
  treeId: string; person: { id: string; displayName: string }; people: PickablePerson[]; initialFiles: File[]; onClose: () => void;
}) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [problems, setProblems] = useState("");
  const [selected, setSelected] = useState([person.id]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const urls = useRef<string[]>([]);
  const uploaded = useRef(0);

  function add(files: File[]) {
    const sorted = sort(files);
    urls.current.push(...sorted.items.map((item) => item.url));
    setItems((current) => [...current, ...sorted.items]);
    setProblems(sorted.problems);
  }
  useEffect(() => { // Object URLs live outside React: make them on mount, release them on unmount.
    const sorted = sort(initialFiles);
    urls.current = sorted.items.map((item) => item.url);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(sorted.items); setProblems(sorted.problems);
    return () => urls.current.forEach((url) => URL.revokeObjectURL(url));
  }, [initialFiles]);

  const patch = (key: number, change: Partial<Item>) => setItems((current) => current.map((item) => item.key === key ? { ...item, ...change } : item));
  const waiting = items.filter((item) => item.state !== "done");
  const canClose = useUnsavedGuard(waiting.length > 0);

  function finish(photos = uploaded.current) {
    if (photos) { router.refresh(); toast(photos === 1 ? "Foto agregada." : `${photos} fotos agregadas.`); }
    onClose();
    focusSection("fotos");
  }

  async function upload() {
    if (!selected.length) return setError("Elige al menos a una persona.");
    setBusy(true); setError("");
    let failed = 0;
    for (const item of waiting) {
      patch(item.key, { state: "sending", message: undefined });
      const form = new FormData();
      form.set("file", item.file);
      form.set("description", item.caption);
      selected.forEach((id) => form.append("personId", id));
      try {
        const response = await fetch(`/api/trees/${treeId}/media`, { method: "POST", body: form });
        const result = await response.json().catch(() => ({}));
        if (response.ok) uploaded.current++; else failed++;
        patch(item.key, response.ok ? { state: "done" } : { state: "failed", message: result.message ?? "No se pudo subir esta foto." });
      } catch { failed++; patch(item.key, { state: "failed", message: "Se perdió la conexión. Inténtalo de nuevo." }); }
    }
    setBusy(false);
    if (!failed) finish(); else setError(failed === 1 ? "Una foto no se pudo subir. Puedes volver a intentarlo." : `${failed} fotos no se pudieron subir. Puedes volver a intentarlo.`);
  }

  const sending = items.findIndex((item) => item.state === "sending");
  const label = busy ? `Subiendo ${sending + 1} de ${items.length}…` : waiting.some((item) => item.state === "failed") ? "Volver a intentar" : waiting.length === 1 ? "Subir foto" : `Subir ${waiting.length} fotos`;

  return <Modal open onOpenChange={() => finish()} busy={busy} onRequestClose={canClose} size="md" title={items.length === 1 ? "Agregar una foto" : "Agregar fotos"} footer={<>
    <Button type="button" variant="outline" disabled={busy} onClick={() => { if (canClose()) finish(); }}>Cancelar</Button>
    <Button type="button" disabled={busy || !waiting.length} onClick={() => void upload()}>{label}</Button>
  </>}>
    <div className="space-y-6">
      <FormError>{problems}</FormError>
      {items.length > 0 && <ul className="space-y-3">{items.map((item, index) => <li key={item.key} className="flex items-center gap-3">
        <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a remote image */}
          <img src={item.url} alt="" className={cn("size-full object-cover transition-opacity", item.state !== "ready" && "opacity-40")} />
          {item.state !== "ready" && <span className="absolute inset-0 grid place-items-center">
            {item.state === "sending" ? <LoaderCircle aria-hidden="true" className="size-6 animate-spin" /> : item.state === "done" ? <Check aria-hidden="true" className="size-6" /> : <CircleAlert aria-hidden="true" className="size-6 text-destructive" />}</span>}
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <Input aria-label={items.length === 1 ? "Qué se ve en la foto" : `Qué se ve en la foto ${index + 1}`} placeholder="Qué se ve, cuándo fue… (opcional)" maxLength={1000} value={item.caption} disabled={busy || item.state === "done"} onChange={(event) => patch(item.key, { caption: event.target.value })} />
          <span className={cn("block truncate text-sm text-muted-foreground", item.message && "whitespace-normal text-destructive")}>{item.state === "done" ? "Subida" : item.message ?? item.file.name}</span>
        </span>
        <Button type="button" variant="ghost" size="icon-sm" disabled={busy || item.state === "done"} aria-label={`Quitar la foto ${index + 1}`} onClick={() => setItems((current) => current.filter(({ key }) => key !== item.key))}><X aria-hidden="true" /></Button>
      </li>)}</ul>}
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => picker.current?.click()}><Plus aria-hidden="true" /> {items.length ? "Elegir más" : "Elegir fotos"}</Button>
      <input ref={picker} type="file" multiple accept={types.join()} className="hidden" tabIndex={-1} aria-hidden="true" onChange={(event) => { add([...event.target.files ?? []]); event.target.value = ""; }} />
      <PersonPicker treeId={treeId} people={people} multiple value={selected} onChange={(ids) => { setSelected(ids); setError(""); }} label={items.length > 1 ? "Quién aparece en ellas" : "Quién aparece"} disabled={busy} />
      <FormError>{error}</FormError>
      <p role="status" className="sr-only">{busy ? label : ""}</p>
    </div>
  </Modal>;
}
