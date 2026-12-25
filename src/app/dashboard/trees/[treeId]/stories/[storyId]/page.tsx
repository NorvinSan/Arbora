import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { BackLink } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { StoryDelete } from "@/components/story-delete";
import { StoryPeople } from "@/components/story-people";
import { Button } from "@/components/ui/button";
import { getAccessibleStory, getStoryNeighbors } from "@/lib/family-stories";
import { requireTree } from "@/lib/tree-access";
import { isUuid } from "@/lib/uuid";

type Props = { params: Promise<{ treeId: string; storyId: string }> };

async function load({ params }: Props) {
  const { treeId, storyId } = await params;
  const access = await requireTree(treeId);
  const story = isUuid(storyId) ? await getAccessibleStory(access.user.id, treeId, storyId) : null;
  if (!story) notFound();
  return { ...access, story };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await load(props)).story.title };
}

const longDate = (date: Date) => date.toLocaleDateString("es-ES", { dateStyle: "long" });

export default async function StoryPage(props: Props) {
  const { user, tree, canEdit, story } = await load(props);
  const { previous, next } = await getStoryNeighbors(tree.id, story.id);
  const base = `/dashboard/trees/${tree.id}/stories`;
  const written = longDate(story.createdAt), edited = longDate(story.updatedAt);
  const crowd = story.participants.length > 6; // A whole wedding goes after the text, not in its way.

  return <PageTransition><div className="page-shell py-4 sm:py-8">
    <div className="flex items-center justify-between gap-4">
      <BackLink href={base}>Historias</BackLink>
      {canEdit && <div className="flex items-center gap-1">
        <StoryDelete userId={user.id} treeId={tree.id} story={{ id: story.id, title: story.title }} />
        <Button asChild variant="outline"><Link href={`${base}/${story.id}/edit`}><Pencil aria-hidden="true" />Editar</Link></Button>
      </div>}
    </div>
    <article className="mx-auto mt-8 max-w-[40rem] sm:mt-14">
      <header>
        <h1 className="page-title [overflow-wrap:anywhere]">{story.title}</h1>
        <p className="mt-4 text-sm text-muted-foreground"><time dateTime={story.createdAt.toISOString()} className="text-copper">{written}</time>{edited !== written && ` · Editada el ${edited}`}</p>
        {!crowd && <div className="mt-6 empty:hidden"><StoryPeople treeId={tree.id} people={story.participants} /></div>}
      </header>
      <div className="mt-9 space-y-6 font-heading text-[1.1875rem] leading-[1.75] [overflow-wrap:anywhere] sm:mt-12 sm:text-xl sm:leading-[1.75]">
        {story.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index} className="whitespace-pre-wrap">{paragraph}</p>)}
      </div>
      {crowd && <div className="mt-10"><StoryPeople treeId={tree.id} people={story.participants} /></div>}
    </article>
    {(previous || next) && <nav aria-label="Más historias" className="mx-auto mt-16 grid max-w-[40rem] gap-x-8 border-t sm:mt-24 sm:grid-cols-2">
      {previous && <Link href={`${base}/${previous.id}`} className="group rounded-lg py-5">
        <span className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft aria-hidden="true" className="size-4 transition-transform group-hover:-translate-x-1" />Historia anterior</span>
        <span className="mt-1 line-clamp-2 font-heading text-xl leading-snug font-medium [overflow-wrap:anywhere] transition-colors group-hover:text-primary">{previous.title}</span>
      </Link>}
      {next && <Link href={`${base}/${next.id}`} className="group rounded-lg py-5 max-sm:border-t max-sm:first:border-t-0 sm:col-start-2 sm:text-right">
        <span className="flex items-center gap-2 text-sm text-muted-foreground sm:justify-end">Historia siguiente<ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" /></span>
        <span className="mt-1 line-clamp-2 font-heading text-xl leading-snug font-medium [overflow-wrap:anywhere] transition-colors group-hover:text-primary">{next.title}</span>
      </Link>}
    </nav>}
  </div></PageTransition>;
}
