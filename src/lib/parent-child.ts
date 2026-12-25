import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { z } from "zod";
import type { createParentChildSchema, deleteParentChildSchema } from "@/lib/tree-form-schemas";
import { withWritableTree } from "@/lib/tree-write";
import type { ActionResult } from "@/lib/action-result";

type Relation = z.output<typeof deleteParentChildSchema>;
type CreateRelation = z.output<typeof createParentChildSchema>;
type TreeTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function insertParentChild(tx: TreeTx, { treeId, parentId, childId, relationType, notes }: CreateRelation): Promise<ActionResult> {
  if (parentId === childId) return { ok: false, message: "Una persona no puede ser su propio progenitor." };
    const people = await tx.execute(sql`
      select id from person where tree_id = ${treeId} and id in (${parentId}, ${childId})
    `);
    if (people.rows.length !== 2) return { ok: false, message: "Ambas personas deben pertenecer al mismo árbol." };

    const duplicate = await tx.execute(sql`
      select 1 from parent_child where tree_id = ${treeId}
        and parent_id = ${parentId} and child_id = ${childId}
    `);
    if (duplicate.rows.length) return { ok: false, message: "Esta relación ya está registrada." };

    const cycle = await tx.execute<{ would_cycle: boolean }>(sql`
      with recursive descendants(id) as (
        select child_id from parent_child where tree_id = ${treeId} and parent_id = ${childId}
        union
        select pc.child_id from parent_child pc
        join descendants d on pc.parent_id = d.id
        where pc.tree_id = ${treeId}
      )
      select exists(select 1 from descendants where id = ${parentId}) as would_cycle
    `);
    if (cycle.rows[0].would_cycle) return { ok: false, message: "Esta relación crearía un ciclo genealógico." };

    await tx.execute(sql`
      insert into parent_child (tree_id, parent_id, child_id, relation_type, notes)
      values (${treeId}, ${parentId}, ${childId}, ${relationType}::parent_relation_type, ${notes || null})
    `);
    return { ok: true };
}

export async function createParentChild(userId: string, input: CreateRelation): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, (tx) => insertParentChild(tx, input));
}

export async function updateParentChild(userId: string, { treeId, parentId, childId, relationType }: CreateRelation): Promise<ActionResult> {
  return withWritableTree(userId, treeId, async (tx) => {
    const updated = await tx.execute(sql`
      update parent_child set relation_type = ${relationType}::parent_relation_type
      where tree_id = ${treeId} and parent_id = ${parentId} and child_id = ${childId} returning parent_id
    `);
    if (!updated.rows.length) return { ok: false, message: "La relación ya no existe." };
    return { ok: true };
  });
}

export async function deleteParentChild(userId: string, { treeId, parentId, childId }: Relation): Promise<ActionResult<{ notes: string | null }>> {
  return withWritableTree<{ ok: true; notes: string | null }>(userId, treeId, async (tx) => {
    const deleted = await tx.execute<{ notes: string | null }>(sql`
      delete from parent_child where tree_id = ${treeId}
        and parent_id = ${parentId} and child_id = ${childId}
      returning notes
    `);
    if (!deleted.rows.length) return { ok: false, message: "La relación ya no existe." };
    return { ok: true, notes: deleted.rows[0].notes };
  });
}
