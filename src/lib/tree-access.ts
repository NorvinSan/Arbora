import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getAccessibleTree } from "@/lib/trees";
import { isUuid } from "@/lib/uuid";

/** Session + tree + role for any page under /dashboard/trees/[treeId]. Missing and forbidden look the same. */
export const requireTree = cache(async (treeId: string) => {
  const { user } = await requireSession();
  if (!isUuid(treeId)) notFound();
  const tree = await getAccessibleTree(user.id, treeId);
  if (!tree) notFound();
  const isOwner = tree.ownerId === user.id;
  return { user, tree, isOwner, canEdit: isOwner || tree.collaboratorRole === "editor" };
});
