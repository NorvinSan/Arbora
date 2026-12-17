export type BranchMode = "ancestors" | "descendants";
export const MAX_GENERATIONS = 12;

export function profilePath(treeId: string, personId: string, context: {
  focus: string | null; mode: string | null; generations: number; guide: boolean;
}) {
  const params = new URLSearchParams();
  const { focus, mode, generations, guide } = context;
  params.set("focus", focus || personId);
  params.set("generations", String(Number.isInteger(generations) && generations >= 1 && generations <= MAX_GENERATIONS ? generations : 4));
  if (focus && (mode === "ancestors" || mode === "descendants")) params.set("mode", mode);
  if (guide) params.set("guide", "1");
  return `/dashboard/trees/${treeId}/people/${personId}?${params}`;
}
