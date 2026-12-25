"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { clearDraft, draftKey } from "@/components/story-draft";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { deleteStoryAction } from "@/lib/story-actions";

export function StoryDelete({ userId, treeId, story }: { userId: string; treeId: string; story: { id: string; title: string } }) {
  const router = useRouter();
  return <ConfirmDialog trigger={<Button type="button" variant="ghost" size="icon" aria-label="Eliminar historia" title="Eliminar historia" className="text-muted-foreground hover:bg-destructive-tint hover:text-destructive"><Trash2 aria-hidden="true" /></Button>}
    title="¿Eliminar esta historia?" confirmLabel="Eliminar historia"
    description={<><span className="[overflow-wrap:anywhere]">«{story.title}»</span> desaparecerá para todas las personas con acceso al árbol. No se puede deshacer.</>}
    action={() => deleteStoryAction({ treeId, storyId: story.id })}
    onSuccess={() => { clearDraft(draftKey(userId, treeId, story.id)); toast("Historia eliminada."); router.replace(`/dashboard/trees/${treeId}/stories`); }} />;
}
