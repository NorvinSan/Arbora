import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoryEditor } from "@/components/story-editor";
import { storyIdeas } from "@/components/story-ideas";
import { requireTree } from "@/lib/tree-access";
import { getAccessiblePeople } from "@/lib/trees";

export const metadata: Metadata = { title: "Nueva historia" };

export default async function NewStoryPage({ params, searchParams }: {
  params: Promise<{ treeId: string }>; searchParams: Promise<{ person?: string | string[]; idea?: string | string[] }>;
}) {
  const { user, tree, canEdit } = await requireTree((await params).treeId);
  if (!canEdit) notFound();
  const [people, { person, idea }] = await Promise.all([getAccessiblePeople(user.id, tree.id), searchParams]);
  return <StoryEditor userId={user.id} treeId={tree.id} people={people} idea={storyIdeas.find((item) => item.id === idea)}
    personIds={people.some(({ id }) => id === person) ? [person as string] : []} />;
}
