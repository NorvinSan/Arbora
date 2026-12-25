import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Network, PenLine } from "lucide-react";
import { cn } from "cn";
import { EventForm } from "@/components/event-form";
import { EmptyState, SectionHeader } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { PersonDocuments } from "@/components/person-documents";
import { PersonEdit } from "@/components/person-edit";
import { dateInProse, PersonFacts } from "@/components/person-facts";
import { PersonFamily } from "@/components/person-family";
import { PersonPhotos } from "@/components/person-photos";
import { PersonPortrait } from "@/components/person-portrait";
import { PersonSectionNav } from "@/components/person-section-nav";
import { PersonTimeline } from "@/components/person-timeline";
import { Button } from "@/components/ui/button";
import { getAccessibleStories } from "@/lib/family-stories";
import { getPersonEvents } from "@/lib/person-events";
import { getPersonDocuments, getPersonPhotos } from "@/lib/person-media";
import { requireTree } from "@/lib/tree-access";
import { MAX_GENERATIONS } from "@/lib/tree-exploration-options";
import { getAccessiblePeople, getAccessiblePerson, getFamilyRelations } from "@/lib/trees";
import { isUuid } from "@/lib/uuid";

type Props = {
  params: Promise<{ treeId: string; personId: string }>;
  searchParams: Promise<{ focus?: string; guide?: string; mode?: string; generations?: string }>;
};

const findPerson = cache(async (treeId: string, personId: string) => {
  const access = await requireTree(treeId);
  return { ...access, person: isUuid(personId) ? await getAccessiblePerson(access.user.id, treeId, personId) : null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { treeId, personId } = await params;
  return { title: (await findPerson(treeId, personId)).person?.displayName ?? "Persona no disponible" };
}

const count = (total: number, one: string, many: string) => total ? [`${total} ${total === 1 ? one : many}`] : [];

export default async function PersonPage({ params, searchParams }: Props) {
  const { treeId, personId } = await params;
  const { user, canEdit, person } = await findPerson(treeId, personId);
  if (!person) notFound();
  const [family, events, stories, photos, documents, people] = await Promise.all([
    getFamilyRelations(treeId, personId), getPersonEvents(treeId, personId), getAccessibleStories(user.id, treeId, { personId }),
    getPersonPhotos(treeId, personId), getPersonDocuments(treeId, personId), canEdit ? getAccessiblePeople(user.id, treeId) : [],
  ]);
  if (!stories) notFound();

  // The branch being explored travels in the query, so going back lands on the same view of the tree.
  const context = await searchParams;
  const focus = context.focus && isUuid(context.focus) ? context.focus : personId;
  const asked = Number(context.generations);
  const generations = Number.isInteger(asked) && asked >= 1 && asked <= MAX_GENERATIONS ? asked : 4;
  const mode = context.mode === "ancestors" || context.mode === "descendants" ? `&mode=${context.mode}` : "";
  const treeQuery = `&generations=${generations}${canEdit && context.guide === "1" ? "&guide=1" : ""}`;
  const profileContext = `?focus=${focus}${treeQuery}${mode}`;
  const treePath = `/dashboard/trees/${treeId}`;

  const birth = events.find((event) => event.type === "birth");
  const death = events.find((event) => event.type === "death");
  const life = [
    birth && birth.year !== null && `Nació ${dateInProse(birth)}`,
    death && death.year !== null ? `Falleció ${dateInProse(death)}` : person.lifeStatus === "deceased" && "Falleció",
  ].filter(Boolean);
  const shortName = person.givenName && person.givenName.length <= 24 ? person.givenName : person.displayName.length <= 24 ? person.displayName : person.displayName.split(/\s+/)[0].slice(0, 24);
  const links = family.parents.length + family.partners.length + family.children.length;
  const losses = [
    ...(person.biography ? ["su biografía"] : []), ...count(events.length, "momento", "momentos"), ...count(links, "vínculo familiar", "vínculos familiares"),
    ...count(photos.filter((photo) => photo.people.length === 1).length, "foto en la que solo aparece esta persona", "fotos en las que solo aparece esta persona"),
    ...count(documents.filter((document) => document.people.length === 1).length, "documento suyo", "documentos suyos"),
  ];
  const edit = { treeId, person, losses };
  const newStory = <Button asChild variant="outline" size="sm" className="max-w-full"><Link href={`${treePath}/stories/new?person=${personId}`}><PenLine aria-hidden="true" /><span className="truncate">Escribir una historia sobre {shortName}</span></Link></Button>;

  const sections = [
    { id: "biografia", label: "Biografía", show: canEdit || !!person.biography },
    { id: "momentos", label: "Momentos", show: canEdit || events.length > 0 },
    { id: "fotos", label: "Fotos", show: canEdit || photos.length > 0 },
    { id: "documentos", label: "Documentos", show: canEdit || documents.length > 0 },
    { id: "historias", label: "Historias", show: canEdit || stories.length > 0 },
  ].filter(({ show }) => show);
  const shows = (id: string) => sections.some((section) => section.id === id);

  return <PageTransition><article className="pb-16 sm:pb-24">
    <header className="relative">
      {/* On desktop the portrait hangs over the edge of the canopy, above the family rail. */}
      <div aria-hidden="true" className="canopy absolute inset-x-0 top-0 bottom-0 lg:bottom-20" />
      <div className="page-shell relative grid text-on-ink lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-x-16">
        <div className="flex min-w-0 flex-col items-start pt-3 pb-8 sm:pt-5 lg:pb-32">
          <Link href={`${treePath}?person=${focus}${treeQuery}${mode}`} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg text-sm font-medium text-on-ink-muted outline-on-ink transition-colors hover:text-on-ink"><ArrowLeft aria-hidden="true" className="size-4 shrink-0" />Volver al árbol</Link>
          <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} sizes="128px" className="travelling-portrait mt-4 size-32 rounded-2xl bg-ink-raised text-on-ink-muted lg:hidden" />
          <h1 className={cn("mt-6 font-heading font-medium tracking-[-0.025em] [overflow-wrap:anywhere] lg:mt-auto lg:pt-12", person.displayName.length > 48 ? "text-3xl sm:text-4xl lg:text-5xl" : "text-[2.75rem] sm:text-6xl lg:text-7xl", "leading-[1.04] sm:leading-[1.02]")}>{person.displayName}</h1>
          {(life.length > 0 || person.whereaboutsStatus === "missing") && <p className="mt-4 font-heading text-lg text-on-ink-muted sm:text-xl">
            {life.join(". ")}{person.whereaboutsStatus === "missing" && <span className="text-on-ink">{life.length > 0 && ". "}Su paradero se desconoce</span>}.</p>}
          <div className="mt-7 flex flex-wrap gap-2">
            <Button asChild variant="on-ink" size="lg"><Link href={`${treePath}?person=${personId}${treeQuery}`}><Network aria-hidden="true" /> Ver en el árbol</Link></Button>
            {canEdit && <PersonEdit key={personId} {...edit} />}
          </div>
        </div>
        <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} sizes="304px" className="travelling-portrait mt-14 h-auto min-h-80 w-full self-stretch rounded-3xl bg-ink-raised text-on-ink-muted max-lg:hidden" />
      </div>
    </header>

    <div className="page-shell lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-x-16">
      <aside aria-label="Familia y datos" className="space-y-8 pt-8 pb-10 lg:sticky lg:top-(--bar) lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-var(--bar))] lg:self-start lg:overflow-y-auto lg:px-2 lg:-mx-2 lg:[scrollbar-width:thin]">
        <PersonFamily key={personId} treeId={treeId} person={{ id: personId, displayName: person.displayName }} family={family} canEdit={canEdit} profileContext={profileContext} treeQuery={treeQuery} />
        <PersonFacts person={person} birth={birth} death={death} />
      </aside>

      <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:-mt-20">
        {sections.length > 1 && <PersonSectionNav sections={sections} />}
        <div className="space-y-14 pt-8 sm:space-y-16 sm:pt-10">
          {sections.length === 0 && <p className="text-muted-foreground">Todavía no se ha contado nada sobre {shortName}.</p>}

          {shows("biografia") && <section id="biografia" tabIndex={-1} aria-labelledby="biografia-titulo" className="scroll-mt-14 outline-none">
            <h2 id="biografia-titulo" className={person.biography ? "sr-only" : "section-title mb-5"}>Biografía</h2>
            {person.biography ? <p className="max-w-[62ch] font-heading text-[1.1875rem] leading-[1.7] whitespace-pre-wrap [overflow-wrap:anywhere] sm:text-xl sm:leading-[1.7]">{person.biography}</p>
              : <div className="space-y-4"><p className="max-w-prose font-heading text-xl leading-relaxed text-muted-foreground">Aún nadie ha contado quién {person.lifeStatus === "deceased" ? "fue" : "es"} {shortName}. Unas pocas líneas bastan para empezar.</p><PersonEdit key={personId} {...edit} biography /></div>}
          </section>}

          {shows("momentos") && <section id="momentos" tabIndex={-1} aria-labelledby="momentos-titulo" className="scroll-mt-14 space-y-6 outline-none">
            <SectionHeader id="momentos-titulo" title="Momentos" action={canEdit && events.length > 0 && <EventForm treeId={treeId} personId={personId} taken={events.map(({ type }) => type).filter((type) => type === "birth" || type === "death")} />} />
            {events.length > 0 ? <PersonTimeline treeId={treeId} personId={personId} events={events} canEdit={canEdit} />
              : <EmptyState inline action={<EventForm treeId={treeId} personId={personId} taken={[]} />}>Su nacimiento es un buen primer momento.</EmptyState>}
          </section>}

          {shows("fotos") && <PersonPhotos key={`fotos-${personId}`} treeId={treeId} person={{ id: personId, displayName: person.displayName }} photos={photos} people={people} canEdit={canEdit} profileContext={profileContext} portraitId={person.profileMediaId} />}
          {shows("documentos") && <PersonDocuments key={`documentos-${personId}`} treeId={treeId} person={{ id: personId, displayName: person.displayName }} documents={documents} people={people} canEdit={canEdit} profileContext={profileContext} />}

          {shows("historias") && <section id="historias" tabIndex={-1} aria-labelledby="historias-titulo" className="scroll-mt-14 space-y-4 outline-none">
            <SectionHeader id="historias-titulo" title="Historias" action={canEdit && stories.length > 0 && newStory} />
            {stories.length === 0 ? <EmptyState inline action={newStory}>Todavía no aparece en ninguna historia.</EmptyState>
              : <ul className="divide-y border-y">{stories.map((story) => <li key={story.id}>
                <Link href={`${treePath}/stories/${story.id}`} className="group block py-5">
                  <h3 className="font-heading text-xl leading-snug font-medium decoration-primary/35 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline sm:text-2xl">{story.title}</h3>
                  <p className="mt-1.5 line-clamp-2 max-w-prose leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{story.body}</p>
                  <span className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="flex shrink-0 -space-x-2">{story.participants.slice(0, 5).map((item) => <PersonPortrait key={item.id} treeId={treeId} mediaId={item.profileMediaId} name={item.displayName} sizes="32px" className="size-8 ring-2 ring-background" />)}</span>
                    <span className="line-clamp-2 min-w-0">{story.participants.length === 1 ? story.participants[0].displayName : `${story.participants.length} personas en esta historia`}</span>
                  </span>
                </Link>
              </li>)}</ul>}
          </section>}
        </div>
      </div>
    </div>
  </article></PageTransition>;
}
