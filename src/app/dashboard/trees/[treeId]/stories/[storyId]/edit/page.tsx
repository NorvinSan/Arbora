import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StoryEditor } from "@/components/story-editor";
import { getAccessibleStory } from "@/lib/family-stories";
import { requireTree } from "@/lib/tree-access";
import { getAccessiblePeople } from "@/lib/trees";
import { isUuid } from "@/lib/uuid";

export const metadata: Metadata = { title: "Editar historia" };

export default async function EditStoryPage({ params }: { params: Promise<{ treeId: string; storyId: string }> }) {
  const { treeId, storyId } = await params;
  const { user, canEdit } = await requireTree(treeId);
  if (!isUuid(storyId)) notFound();
  if (!canEdit) redirect(`/dashboard/trees/${treeId}/stories/${storyId}`);
  const [story, people] = await Promise.all([getAccessibleStory(user.id, treeId, storyId), getAccessiblePeople(user.id, treeId)]);
  if (!story) notFound();
  return <StoryEditor key={story.id} userId={user.id} treeId={treeId} people={people} story={{
    id: story.id, title: story.title, body: story.body, personIds: story.participants.map(({ id }) => id), updatedAt: story.updatedAt.toISOString(),
  }} />;
}
