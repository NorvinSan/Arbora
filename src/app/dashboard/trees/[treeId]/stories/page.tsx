import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpenText, PenLine } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { StoryDraftNotice } from "@/components/story-draft-notice";
import { storyIdeas } from "@/components/story-ideas";
import { StoryFaces } from "@/components/story-people";
import { Button } from "@/components/ui/button";
import { getAccessibleStories } from "@/lib/family-stories";
import { requireTree } from "@/lib/tree-access";

export const metadata: Metadata = { title: "Historias" };

export default async function StoriesPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { user, tree, canEdit } = await requireTree((await params).treeId);
  const stories = await getAccessibleStories(user.id, tree.id);
  if (!stories) notFound();
  const base = `/dashboard/trees/${tree.id}/stories`;
  const write = canEdit && <Button asChild><Link href={`${base}/new`}><PenLine aria-hidden="true" />Escribir una historia</Link></Button>;

  if (!stories.length) return <div className="page-shell py-8 sm:py-12">
    {canEdit ? <>
      <section className="canopy rounded-3xl px-6 py-10 sm:px-12 sm:py-16">
        <h1 className="page-title max-w-xl">Lo que se cuenta en la mesa merece quedarse</h1>
        <p className="mt-4 max-w-prose text-lg text-on-ink-muted">Escribe la primera historia de esta familia. No hace falta que sea larga ni perfecta.</p>
        <Button asChild variant="on-ink" size="lg" className="mt-8"><Link href={`${base}/new`}><PenLine aria-hidden="true" />Escribir una historia</Link></Button>
      </section>
      <StoryDraftNotice userId={user.id} treeId={tree.id} />
      <h2 className="mt-12 text-muted-foreground">Si no sabes por dónde empezar</h2>
      <ul className="mt-2 divide-y border-b">{storyIdeas.map((idea) => <li key={idea.id}>
        <Link href={`${base}/new?idea=${idea.id}`} className="group flex items-center gap-4 rounded-lg py-5">
          <span className="min-w-0 flex-1"><span className="block font-heading text-2xl leading-tight font-medium transition-colors group-hover:text-primary">{idea.title}</span><span className="mt-1 block text-muted-foreground">{idea.prompt}</span></span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
        </Link>
      </li>)}</ul>
    </> : <><PageHeader title="Historias" /><EmptyState icon={<BookOpenText />} title="Aún no hay historias">Cuando alguien de la familia escriba una, podrás leerla aquí.</EmptyState></>}
  </div>;

  return <PageTransition><div className="page-shell py-8 sm:py-12">
    <PageHeader title="Historias" description="Lo que la familia recuerda y cuenta." action={write} />
    {canEdit && <StoryDraftNotice userId={user.id} treeId={tree.id} />}
    <ul className="mt-8 divide-y border-t sm:mt-10">
      {stories.map((story) => <li key={story.id} className="group relative grid gap-x-10 gap-y-3 py-8 md:grid-cols-[10rem_minmax(0,1fr)] sm:py-10">
        <time dateTime={story.createdAt.toISOString()} className="text-sm text-copper md:pt-2">{story.createdAt.toLocaleDateString("es-ES", { dateStyle: "long" })}</time>
        <div className="max-w-2xl min-w-0">
          <h2 className="font-heading text-[1.75rem] leading-[1.15] font-medium tracking-[-0.015em] [overflow-wrap:anywhere] sm:text-[2rem]">
            <Link href={`${base}/${story.id}`} className="rounded-sm transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-primary">{story.title}</Link>
          </h2>
          <p className="mt-3 line-clamp-3 font-heading text-lg leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{story.body.slice(0, 400).replace(/\s+/g, " ")}</p>
          {story.participants.length > 0 && <div className="mt-5"><StoryFaces treeId={tree.id} people={story.participants} /></div>}
        </div>
      </li>)}
    </ul>
  </div></PageTransition>;
}
