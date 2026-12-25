import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { RelationType } from "@/lib/labels";
import { isUuid } from "@/lib/uuid";
import { MAX_GENERATIONS, type BranchMode } from "@/lib/tree-exploration-options";

export async function getTreeBranch(userId: string, treeId: string, personId: string, mode: BranchMode, generations: number) {
  if (!isUuid(treeId) || !isUuid(personId) || !["ancestors", "descendants"].includes(mode) ||
    !Number.isInteger(generations) || generations < 1 || generations > MAX_GENERATIONS) return null;

  const upwards = mode === "ancestors";
  // UNION deduplicates a person at each depth; the cap also bounds malformed cycles.
  const result = await db.execute<{ id: string; parent_id: string | null; child_id: string | null; relation_type: RelationType | null }>(sql`
    with recursive walk(id, depth) as (
      select p.id, 0 from person p
      join family_tree t on t.id = p.tree_id
      where p.tree_id = ${treeId}::uuid and p.id = ${personId}::uuid
        and (t.owner_id = ${userId} or exists (
          select 1 from tree_collaborator c where c.tree_id = t.id and c.user_id = ${userId}
        ))
      union
      select ${upwards ? sql`pc.parent_id` : sql`pc.child_id`}, w.depth + 1
      from walk w join parent_child pc on pc.tree_id = ${treeId}::uuid
        and ${upwards ? sql`pc.child_id` : sql`pc.parent_id`} = w.id
      where w.depth < ${generations}
    ), reached as (
      select id, min(depth) as depth from walk group by id
    )
    select r.id::text, pc.parent_id::text, pc.child_id::text, pc.relation_type
    from reached r
    left join parent_child pc on pc.tree_id = ${treeId}::uuid and pc.parent_id = r.id
      and exists (select 1 from reached other where other.id = pc.child_id)
    order by r.depth, r.id
  `);
  if (!result.rows.length) return null;
  const links = result.rows.flatMap(({ parent_id, child_id, relation_type }) => parent_id && child_id && relation_type
    ? [{ parentId: parent_id, childId: child_id, relationType: relation_type }] : []);
  const children = new Map<string, string[]>();
  for (const { parentId, childId } of links) children.set(parentId, [...children.get(parentId) ?? [], childId]);
  // Great-grandmother -> mother "no especificado" adds nothing when the grandmother in between is known.
  // Adoptions and births that skip a generation (a grandmother who adopts) are facts of their own and stay.
  const explained = (from: string, to: string) => {
    const stack = (children.get(from) ?? []).filter((id) => id !== to), seen = new Set(stack);
    while (stack.length) for (const id of children.get(stack.pop()!) ?? []) {
      if (id === to) return true;
      if (!seen.has(id)) { seen.add(id); stack.push(id); }
    }
    return false;
  };
  return {
    personIds: [...new Set(result.rows.map((row) => row.id))],
    edges: links.filter((link) => link.relationType !== "other" || !explained(link.parentId, link.childId)),
  };
}
