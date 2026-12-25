/** A story in progress, kept in this browser until it is saved or discarded. */
export type StoryDraft = { title: string; body: string; personIds: string[]; savedAt: string; basedOn: string | null };

export const draftKey = (userId: string, treeId: string, storyId?: string) => `arbora:story-draft:${userId}:${treeId}:${storyId ?? "new"}`;

// Storage can be blocked or full. Every function here reports that instead of throwing.
export function readDraft(key: string): StoryDraft | null {
  try {
    const draft = JSON.parse(window.localStorage.getItem(key) ?? "null") as Partial<StoryDraft> | null;
    if (!draft || typeof draft.title !== "string" || typeof draft.body !== "string" || !(draft.title.trim() || draft.body.trim())) return null;
    return {
      title: draft.title, body: draft.body, savedAt: String(draft.savedAt ?? ""), basedOn: draft.basedOn ?? null,
      personIds: Array.isArray(draft.personIds) ? draft.personIds.filter((id) => typeof id === "string") : [],
    };
  } catch { return null; }
}

export function writeDraft(key: string, draft: StoryDraft) {
  try { window.localStorage.setItem(key, JSON.stringify(draft)); return true; } catch { return false; }
}

export function clearDraft(key: string) {
  try { window.localStorage.removeItem(key); } catch { /* Nothing was stored. */ }
}
