import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { familyTree, media, person, personEvent, personMedia } from "@/db/app-schema";
import { discardFiles } from "@/lib/media-storage";
import { withWritableTree } from "@/lib/tree-write";
import type { z } from "zod";
import type { addPersonSchema, createTreeSchema, deletePersonSchema, deleteTreeSchema, updateBiographySchema, updatePersonSchema, updateTreeSchema } from "@/lib/tree-form-schemas";
import type { ActionResult } from "@/lib/action-result";

type TreeTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function insertPerson(tx: TreeTx, input: z.output<typeof addPersonSchema>) {
  const [member] = await tx.insert(person).values({
    treeId: input.treeId, displayName: input.displayName,
    givenName: input.givenName || null, familyName: input.familyName || null,
    lifeStatus: input.lifeStatus, whereaboutsStatus: input.whereaboutsStatus,
  }).returning({ id: person.id });
  return member.id;
}

export async function createTree(userId: string, input: z.output<typeof createTreeSchema>): Promise<ActionResult<{ id: string }>> {
  const [tree] = await db.insert(familyTree).values({
    ownerId: userId, name: input.name, description: input.description || null,
  }).returning({ id: familyTree.id });
  return { ok: true, id: tree.id };
}

export async function addPerson(userId: string, input: z.output<typeof addPersonSchema>): Promise<ActionResult<{ id: string }>> {
  return withWritableTree<{ ok: true; id: string }>(userId, input.treeId, async (tx) => {
    return { ok: true, id: await insertPerson(tx, input) };
  });
}

export async function updatePerson(userId: string, input: z.output<typeof updatePersonSchema>): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, async (tx) => {
    if (input.lifeStatus !== "deceased") {
      const [death] = await tx.select({ id: personEvent.id }).from(personEvent)
        .where(and(eq(personEvent.treeId, input.treeId), eq(personEvent.personId, input.personId), eq(personEvent.type, "death"))).limit(1);
      if (death) return { ok: false, message: "Esta persona tiene un fallecimiento registrado. Elimínalo de sus momentos antes de cambiar su estado." };
    }
    const updated = await tx.update(person).set({
      displayName: input.displayName, givenName: input.givenName || null, familyName: input.familyName || null,
      lifeStatus: input.lifeStatus, whereaboutsStatus: input.whereaboutsStatus, biography: input.biography || null, updatedAt: new Date(),
    }).where(and(eq(person.treeId, input.treeId), eq(person.id, input.personId))).returning({ id: person.id });
    return updated.length ? { ok: true } : { ok: false, message: "La persona ya no pertenece a este árbol." };
  });
}

export async function updateBiography(userId: string, { treeId, personId, biography }: z.output<typeof updateBiographySchema>): Promise<ActionResult> {
  return withWritableTree(userId, treeId, async (tx) => {
    const updated = await tx.update(person).set({ biography: biography || null, updatedAt: new Date() })
      .where(and(eq(person.treeId, treeId), eq(person.id, personId))).returning({ id: person.id });
    return updated.length ? { ok: true } : { ok: false, message: "La persona ya no pertenece a este árbol." };
  });
}

/** Links, events and tags cascade. Files that showed only this person go too; shared ones stay. */
export async function deletePerson(userId: string, { treeId, personId }: z.output<typeof deletePersonSchema>): Promise<ActionResult> {
  const result = await withWritableTree<{ ok: true; keys: string[] }>(userId, treeId, async (tx) => {
    const exclusive = await tx.select({ id: media.id }).from(media).where(and(eq(media.treeId, treeId),
      sql`exists (select 1 from ${personMedia} pm where pm.tree_id = ${treeId} and pm.media_id = ${media.id} and pm.person_id = ${personId})`,
      sql`not exists (select 1 from ${personMedia} pm where pm.tree_id = ${treeId} and pm.media_id = ${media.id} and pm.person_id <> ${personId})`));
    const deleted = await tx.delete(person).where(and(eq(person.treeId, treeId), eq(person.id, personId))).returning({ id: person.id });
    if (!deleted.length) return { ok: false, message: "La persona ya no pertenece a este árbol." };
    const files = exclusive.length ? await tx.delete(media).where(and(eq(media.treeId, treeId), inArray(media.id, exclusive.map(({ id }) => id))))
      .returning({ key: media.storageKey }) : [];
    return { ok: true, keys: files.map(({ key }) => key) };
  });
  if (!result.ok) return result;
  await discardFiles(result.keys);
  return { ok: true };
}

export async function updateTree(userId: string, input: z.output<typeof updateTreeSchema>): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, async (tx) => {
    await tx.update(familyTree).set({ name: input.name, description: input.description || null, updatedAt: new Date() }).where(eq(familyTree.id, input.treeId));
    return { ok: true };
  });
}

/** Only the owner may delete a tree; editors get the same answer as strangers. */
export async function deleteTree(userId: string, { treeId }: z.output<typeof deleteTreeSchema>): Promise<ActionResult> {
  const keys = await db.transaction(async (tx) => {
    const [owned] = await tx.select({ id: familyTree.id }).from(familyTree)
      .where(and(eq(familyTree.id, treeId), eq(familyTree.ownerId, userId))).for("update");
    if (!owned) return null;
    const files = await tx.select({ key: media.storageKey }).from(media).where(eq(media.treeId, treeId));
    await tx.delete(familyTree).where(eq(familyTree.id, treeId));
    return files.map(({ key }) => key);
  });
  if (!keys) return { ok: false, message: "Solo quien creó el árbol puede eliminarlo." };
  await discardFiles(keys);
  return { ok: true };
}
