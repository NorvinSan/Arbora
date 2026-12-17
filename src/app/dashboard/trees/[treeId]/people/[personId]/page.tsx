import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BookOpen, GitBranch, MapPin, UsersRound } from "lucide-react";
import { RemoveRelationButton } from "@/components/remove-relation-button";
import { RemovePartnershipButton } from "@/components/remove-partnership-button";
import { EventForm } from "@/components/event-form";
import { eventLabels, formatEventDate } from "@/lib/event-form-schemas";
import { getPersonEvents } from "@/lib/person-events";
import { getAccessibleStories } from "@/lib/family-stories";
import { requireSession } from "@/lib/session";
import { getAccessiblePerson, getAccessibleTree, getFamilyRelations } from "@/lib/trees";
import { MAX_GENERATIONS } from "@/lib/tree-exploration-options";
import { PersonPortrait } from "@/components/person-portrait";
import { PersonPhotos } from "@/components/person-photos";
import { PersonDocuments } from "@/components/person-documents";
import { getPersonDocuments, getPersonPhotos } from "@/lib/person-media";
import { getAccessiblePeople } from "@/lib/trees";


const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const labels = { biological: "Biológico", adoptive: "Adoptivo", other: "No especificado" };
const partnershipLabels = { marriage: "Matrimonio", union: "Unión", partnership: "Pareja" };

export default async function PersonPage({ params, searchParams }: { params: Promise<{ treeId: string; personId: string }>; searchParams: Promise<{ focus?: string; guide?: string; mode?: string; generations?: string }> }) {
  const { user } = await requireSession();
  const { treeId, personId } = await params;
  if (!uuid.test(treeId) || !uuid.test(personId)) notFound();

  const tree = await getAccessibleTree(user.id, treeId);
  if (!tree) notFound();
  const member = await getAccessiblePerson(user.id, treeId, personId);
  if (!member) notFound();
  const [{ parents, children, partners }, events, stories, photos, documents, people] = await Promise.all([getFamilyRelations(treeId, personId), getPersonEvents(treeId, personId), getAccessibleStories(user.id, treeId, { personId }), getPersonPhotos(treeId, personId), getPersonDocuments(treeId, personId), getAccessiblePeople(user.id, treeId)]);
  if (!stories) notFound();
  const canEdit = tree.ownerId === user.id || tree.collaboratorRole === "editor";
  const profilePhoto = photos.find((photo) => photo.isProfile) ?? photos[0];
  const context = await searchParams;
  const savedFocus = context.focus && uuid.test(context.focus) ? context.focus : personId;
  const generationCount = Number(context.generations);
  const generations = Number.isInteger(generationCount) && generationCount >= 1 && generationCount <= MAX_GENERATIONS ? generationCount : 4;
  const mode = context.mode === "ancestors" || context.mode === "descendants" ? context.mode : null;
  const guide = canEdit && context.guide === "1" ? "&guide=1" : "";
  const treeUrl = (focus: string, branch: string | null = null) => `/dashboard/trees/${treeId}?person=${focus}&generations=${generations}${branch ? `&mode=${branch}` : ""}${guide}`;
  const profileContext = `?focus=${savedFocus}&generations=${generations}${mode ? `&mode=${mode}` : ""}${guide}`;

  return (
    <article className="atlas atlas-profile mx-auto max-w-5xl space-y-9">
      <Link href={treeUrl(savedFocus, mode)} className="atlas-back">
        <ArrowLeft className="size-4 shrink-0" /> Volver al árbol · {tree.name}
      </Link>
      <header className="atlas-cover">
        <PersonPortrait treeId={treeId} mediaId={profilePhoto?.id} name={member.displayName} className="atlas-portrait" sizes="200px" />
        <div className="relative min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-[#b6e7cc]">
            <GitBranch className="size-4" /> Perfil familiar
          </p>
          <h1 className="my-3 font-heading text-4xl leading-[1.04] tracking-tight sm:text-6xl">{member.displayName}</h1>
          <p className="text-sm text-[#dbece2]">
            {member.lifeStatus === "living" ? "Vive" : member.lifeStatus === "deceased" ? "Fallecido/a" : "Estado vital desconocido"}
            {member.whereaboutsStatus === "missing" ? " · Paradero desconocido" : ""}
          </p>
        </div>
      </header>
      {member.biography && <p className="max-w-[68ch] whitespace-pre-wrap text-lg leading-relaxed text-[#284538] sm:text-xl">{member.biography}</p>}
      <section aria-label="Historia de vida" className="atlas-history">
        <h2 className="section-title">Historia de vida</h2>
        {canEdit && <div className="atlas-add"><EventForm treeId={treeId} personId={personId} /></div>}
        {events.length === 0 ? <p className="mt-5 text-[#52685f]">Todavía no hay acontecimientos registrados para esta persona.</p> : (
          <ol className="atlas-timeline">
            {events.map((event) => <li key={event.id}>
              <p className="atlas-date">{formatEventDate(event.year, event.month, event.day, event.qualifier)}</p>
              <div className="min-w-0">
                <p className="mb-1 text-sm font-semibold text-[#386550]">{eventLabels[event.type]}</p>
                <h3 className="font-heading text-2xl leading-tight tracking-tight text-[#163a30] sm:text-3xl">{event.title}</h3>
                {event.place && <p className="mt-2 flex items-center gap-1.5 text-sm text-[#456353]">
                  <MapPin className="size-4 shrink-0" /><span className="sr-only">Lugar: </span>{event.place}
                </p>}
                {event.description && <p className="mt-3 max-w-[65ch] whitespace-pre-wrap leading-7 text-[#324c41]">{event.description}</p>}
                {canEdit && <EventForm treeId={treeId} personId={personId} event={event} />}
              </div>
            </li>)}
          </ol>
        )}
      </section>
      <nav aria-label="Explorar el árbol" className="flex flex-wrap gap-2">
        <Link className="atlas-chip" href={treeUrl(personId)}>Ver en el árbol</Link>
        <Link className="atlas-chip" href={treeUrl(personId, "ancestors")}>Ver ascendientes</Link>
        <Link className="atlas-chip" href={treeUrl(personId, "descendants")}>Ver descendientes</Link>
      </nav>
      <PersonPhotos key={`photos-${personId}`} treeId={treeId} personId={personId} photos={photos} people={people} canEdit={canEdit} profileContext={profileContext} />
      <PersonDocuments key={`docs-${personId}`} treeId={treeId} personId={personId} documents={documents} people={people} canEdit={canEdit} profileContext={profileContext} />
      <section aria-label="Historias familiares" className="space-y-5">
        <div><p className="eyebrow mb-2 inline-flex items-center gap-2"><BookOpen className="size-4" /> Recuerdos compartidos</p><h2 className="section-title">Historias familiares</h2></div>
        {stories.length === 0 ? <p className="soft-panel border-dashed p-6 text-sm text-[#718274]">Todavía no hay relatos asociados a esta persona. <Link className="text-link" href={`/dashboard/trees/${treeId}/stories`}>Ver las historias del árbol</Link></p> :
          <ul className="grid gap-4 sm:grid-cols-2">{stories.map((story) => <li key={story.id} className="soft-panel space-y-2 p-5"><p className="text-xs text-[#718274]">{story.createdAt.toLocaleDateString("es-ES", { dateStyle: "long" })}</p><Link className="text-link font-heading text-xl" href={`/dashboard/trees/${treeId}/stories/${story.id}`}>{story.title}</Link><p className="line-clamp-2 whitespace-pre-wrap text-sm text-[#516655]">{story.body}</p></li>)}</ul>}
      </section>
      <section aria-label="Familiares" className="space-y-6">
        <div><p className="eyebrow mb-2">Personas que nos conectan</p><h2 className="section-title">Vínculos familiares</h2></div>
        <div className="grid items-start gap-6 lg:grid-cols-2">
        {([
          { title: "Progenitores", relatives: parents, isParent: true },
          { title: "Hijos e hijas", relatives: children, isParent: false },
        ] as const).map(({ title, relatives, isParent }) => (
          <div key={title} className="soft-panel space-y-5 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-heading text-xl font-semibold text-[#193d2b]">{title}</h3><span className="rounded-full bg-[#edf4e9] px-2.5 py-1 text-xs font-semibold text-[#4d7955]">{relatives.length}</span></div>
             {relatives.length === 0 ? <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#dce8d8] bg-[#fbfcf9] p-5 text-sm text-[#718274]"><UsersRound className="size-5 shrink-0" /> No hay {isParent ? "ascendientes" : "descendientes"} registrados.</div> : (
              <ul className="space-y-3">
                {relatives.map((relative) => (
                  <li key={relative.id} className="rounded-xl border border-[#e1e9de] bg-[#fcfdfb] p-4">
                     <div className="flex items-center gap-3"><span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e8f1e4] font-heading text-lg text-[#356747]">{relative.displayName.charAt(0).toLocaleUpperCase("es")}</span><div className="min-w-0 flex-1"><Link href={`/dashboard/trees/${treeId}/people/${relative.id}${profileContext}`} className="text-link inline-flex max-w-full items-center gap-1 text-sm"><span className="truncate">{relative.displayName}</span><ArrowUpRight className="size-3.5 shrink-0" /></Link><p className="mt-1 text-xs text-[#738675]">{labels[relative.relationType]} · <Link className="text-link" href={treeUrl(relative.id)}>Ver en árbol</Link></p></div></div>
                    {canEdit && <details><summary className="atlas-edit">Gestionar vínculo</summary><RemoveRelationButton treeId={treeId} parentId={isParent ? relative.id : personId} childId={isParent ? personId : relative.id} /></details>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        </div>
      </section>
      <section aria-label="Parejas" className="space-y-6">
        <div><p className="eyebrow mb-2">Vínculos de pareja</p><h2 className="section-title">Parejas</h2></div>
        {partners.length === 0 ? (
          <div className="soft-panel border-dashed p-5 text-sm text-[#718274]">No hay relaciones de pareja registradas.</div>
        ) : (
          <ul className="grid items-start gap-4 sm:grid-cols-2">
            {partners.map((partner) => (
              <li key={partner.partnershipId} className="soft-panel space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                     <Link href={`/dashboard/trees/${treeId}/people/${partner.id}${profileContext}`} className="text-link inline-flex max-w-full items-center gap-1 font-semibold"><span className="truncate">{partner.displayName}</span><ArrowUpRight className="size-4 shrink-0" /></Link>
                     <p className="mt-1 text-sm text-[#667a6a]">{partnershipLabels[partner.kind]}</p>
                     <Link className="text-link text-xs" href={treeUrl(partner.id)}>Ver en árbol</Link>
                  </div>
                </div>
                <p className="text-sm text-[#667a6a]">Inicio: {partner.startYear === null ? "Sin fecha de inicio" : formatEventDate(partner.startYear, partner.startMonth, partner.startDay, partner.startQualifier)}</p>
                <p className="text-sm text-[#667a6a]">Fin: {partner.endYear === null ? "Sin fecha de fin" : formatEventDate(partner.endYear, partner.endMonth, partner.endDay, partner.endQualifier)}</p>
                {canEdit && <details><summary className="atlas-edit">Gestionar pareja</summary><RemovePartnershipButton treeId={treeId} partnershipId={partner.partnershipId} /></details>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
