"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { draftKey, readDraft } from "@/components/story-draft";

const subscribe = (listener: () => void) => { window.addEventListener("storage", listener); return () => window.removeEventListener("storage", listener); };

/** Points back to an unfinished story from the index. */
export function StoryDraftNotice({ userId, treeId }: { userId: string; treeId: string }) {
  const title = useSyncExternalStore(subscribe, () => { const draft = readDraft(draftKey(userId, treeId)); return draft && (draft.title.trim() || "Sin título"); }, () => null);
  if (!title) return null;
  return <p className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-tint px-4 py-2 text-sm">
    <span className="min-w-0 py-1 [overflow-wrap:anywhere]">Dejaste una historia a medias: <strong className="font-medium">{title}</strong></span>
    <Link href={`/dashboard/trees/${treeId}/stories/new`} className="text-link inline-flex min-h-10 items-center">Seguir escribiendo</Link>
  </p>;
}
