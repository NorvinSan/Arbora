"use client";

import { useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { ImagePlus } from "lucide-react";
import { cn } from "cn";
import { EmptyState, SectionHeader } from "@/components/page-parts";
import { PersonPhotoUpload } from "@/components/person-photo-upload";
import { PersonPhotoViewer } from "@/components/person-photo-viewer";
import type { PickablePerson } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import type { getPersonPhotos } from "@/lib/person-media";

export type Photo = Awaited<ReturnType<typeof getPersonPhotos>>[number];
export const photoUrl = (treeId: string, id: string) => `/api/trees/${treeId}/media/${id}`;
/** File names such as IMG_2041 say nothing: name the people instead. */
export const photoName = (photo: Photo) => photo.description || `Foto de ${new Intl.ListFormat("es").format(photo.people.map((person) => person.displayName))}`;

export function PersonPhotos({ treeId, person, photos, people, canEdit, profileContext, portraitId }: {
  treeId: string; person: { id: string; displayName: string }; photos: Photo[]; people: PickablePerson[]; canEdit: boolean; profileContext: string; portraitId: string | null;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [viewing, setViewing] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const hasFiles = (event: DragEvent) => canEdit && !files.length && event.dataTransfer.types.includes("Files");
  const add = <Button type="button" variant="outline" size="sm" onClick={() => picker.current?.click()}><ImagePlus aria-hidden="true" /> Agregar fotos</Button>;

  return <section id="fotos" tabIndex={-1} aria-labelledby="fotos-titulo" className="relative scroll-mt-14 space-y-5 outline-none"
    onDragOver={(event) => { if (hasFiles(event)) { event.preventDefault(); setDragging(true); } }}
    onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
    onDrop={(event) => { if (!hasFiles(event)) return; event.preventDefault(); setDragging(false); setFiles([...event.dataTransfer.files]); }}>
    <SectionHeader id="fotos-titulo" title="Fotos" action={photos.length > 0 && canEdit && add} />
    {photos.length === 0 ? <EmptyState inline action={add}>Todavía no hay fotos suyas. También puedes arrastrarlas hasta aquí.</EmptyState>
      : <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">{photos.map((photo) => <li key={photo.id} className="min-w-0">
        <button type="button" id={`foto-${photo.id}`} onClick={() => setViewing(photo.id)} aria-label={`Ver ${photoName(photo)}`} className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-muted">
          <Image src={photoUrl(treeId, photo.id)} alt="" fill unoptimized sizes="(max-width: 640px) 50vw, 240px" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
        </button>
        {(photo.description || photo.id === portraitId) && <p className="mt-2 text-sm leading-snug [overflow-wrap:anywhere]">
          {photo.description && <span className="line-clamp-2">{photo.description}</span>}
          {photo.id === portraitId && photos.length > 1 && <span className="block text-muted-foreground">Su retrato</span>}</p>}
      </li>)}</ul>}
    {canEdit && <input ref={picker} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" tabIndex={-1} aria-hidden="true"
      onChange={(event) => { setFiles([...event.target.files ?? []]); event.target.value = ""; }} />}
    <div aria-hidden="true" className={cn("pointer-events-none absolute -inset-3 !m-0 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-tint/90 font-heading text-2xl opacity-0 transition-opacity", dragging && "opacity-100")}>Suelta las fotos aquí</div>
    {files.length > 0 && <PersonPhotoUpload treeId={treeId} person={person} people={people} initialFiles={files} onClose={() => setFiles([])} />}
    {viewing && <PersonPhotoViewer treeId={treeId} person={person} people={people} photos={photos} portraitId={portraitId} currentId={viewing} canEdit={canEdit} profileContext={profileContext}
      onChange={setViewing} onClose={() => setViewing(null)} />}
  </section>;
}
