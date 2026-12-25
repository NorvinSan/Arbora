"use server";

import { requireSession } from "@/lib/session";
import { getTreeBranch } from "@/lib/tree-exploration";
import { getAccessibleTreeGraph } from "@/lib/tree-graph-data";
import { isUuid } from "@/lib/uuid";
import type { BranchMode } from "@/lib/tree-exploration-options";

export async function getTreeBranchAction(treeId: string, personId: string, mode: BranchMode, generations: number) {
  const { user } = await requireSession();
  return getTreeBranch(user.id, treeId, personId, mode, generations);
}

export async function getTreeGraphAction(treeId: string) {
  const { user } = await requireSession();
  if (!isUuid(treeId)) return null;
  return getAccessibleTreeGraph(user.id, treeId);
}
