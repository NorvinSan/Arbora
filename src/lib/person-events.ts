import "server-only";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { person, personEvent } from "@/db/app-schema";
import type { eventSchema, updateEventSchema, deleteEventSchema } from "@/lib/event-form-schemas";
import { historicalDateParts, historicalDateValue, isDateOrderValid } from "@/lib/historical-date";
import { withWritableTree } from "@/lib/tree-write";
import type { z } from "zod";
import type { ActionResult } from "@/lib/action-result";

type Create = z.output<typeof eventSchema>;
type Update = z.output<typeof updateEventSchema>;
type Delete = z.output<typeof deleteEventSchema>;

// The caller verifies access to the person before using this read.
export async function getPersonEvents(treeId: string, personId: string) {
  return db.select({
    id: personEvent.id, type: personEvent.type, title: personEvent.title,
    description: personEvent.description, place: personEvent.place,
    year: personEvent.year, month: personEvent.month, day: personEvent.day,
    qualifier: personEvent.qualifier,
  }).from(personEvent).where(and(eq(personEvent.treeId, treeId), eq(personEvent.personId, personId)))
    .orderBy(sql`${personEvent.year} asc nulls last`, asc(personEvent.month), asc(personEvent.day), asc(personEvent.createdAt), asc(personEvent.id));
}

type TreeTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Same rule as the GEDCOM importer, so an exported tree can always be imported again.
// An event being edited is left out: turning a birth into a death must not compare it with itself.
async function vitalDatesInOrder(tx: TreeTx, input: Create, editedId?: string) {
  if ((input.type !== "birth" && input.type !== "death") || !input.date) return true;
  const [other] = await tx.select({ year: personEvent.year, month: personEvent.month, day: personEvent.day }).from(personEvent)
    .where(and(eq(personEvent.treeId, input.treeId), eq(personEvent.personId, input.personId), eq(personEvent.type, input.type === "birth" ? "death" : "birth"),
      editedId ? ne(personEvent.id, editedId) : undefined)).limit(1);
  if (!other) return true;
  const otherDate = historicalDateValue(other.year, other.month, other.day);
  return input.type === "birth" ? isDateOrderValid(input.date, otherDate) : isDateOrderValid(otherDate, input.date);
}
const wrongOrder = { ok: false, message: "El fallecimiento no puede ser anterior al nacimiento." } as const;

// A recorded death settles the life status; removing it does not guess the opposite.
async function markDeceased(tx: TreeTx, { treeId, personId, type }: Create) {
  if (type === "death") await tx.update(person).set({ lifeStatus: "deceased", updatedAt: new Date() })
    .where(and(eq(person.treeId, treeId), eq(person.id, personId)));
}

export async function createPersonEvent(userId: string, input: Create): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, async (tx) => {
    const [member] = await tx.select({ id: person.id }).from(person)
      .where(and(eq(person.treeId, input.treeId), eq(person.id, input.personId))).limit(1);
    if (!member) return { ok: false, message: "La persona no pertenece a este árbol." };
    if (!await vitalDatesInOrder(tx, input)) return wrongOrder;
    const inserted = await tx.insert(personEvent).values({
      treeId: input.treeId, personId: input.personId, type: input.type, title: input.title,
      description: input.description || null, place: input.place || null,
      ...historicalDateParts(input.date, input.qualifier),
    }).onConflictDoNothing().returning({ id: personEvent.id });
    if (!inserted.length) return { ok: false, message: "Ya existe un nacimiento o fallecimiento para esta persona." };
    await markDeceased(tx, input);
    return { ok: true };
  });
}

export async function updatePersonEvent(userId: string, input: Update): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, async (tx) => {
    if (!await vitalDatesInOrder(tx, input, input.eventId)) return wrongOrder;
    const updated = await tx.update(personEvent).set({
      type: input.type, title: input.title, description: input.description || null,
      place: input.place || null, ...historicalDateParts(input.date, input.qualifier), updatedAt: new Date(),
    }).where(and(eq(personEvent.id, input.eventId), eq(personEvent.treeId, input.treeId), eq(personEvent.personId, input.personId)))
      .returning({ id: personEvent.id });
    if (!updated.length) return { ok: false, message: "Ese momento ya no existe." };
    await markDeceased(tx, input);
    return { ok: true };
  });
}

export async function deletePersonEvent(userId: string, input: Delete): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, async (tx) => {
    const deleted = await tx.delete(personEvent).where(and(
      eq(personEvent.id, input.eventId), eq(personEvent.treeId, input.treeId), eq(personEvent.personId, input.personId),
    )).returning({ id: personEvent.id });
    if (!deleted.length) return { ok: false, message: "Ese momento ya no existe." };
    return { ok: true };
  });
}
