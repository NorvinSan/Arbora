import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { z } from "zod";
import type { createPartnershipSchema, deletePartnershipSchema, updatePartnershipSchema } from "@/lib/tree-form-schemas";
import { withWritableTree } from "@/lib/tree-write";
import { historicalDateParts, isDateOrderValid } from "@/lib/historical-date";
import type { ActionResult } from "@/lib/action-result";

type Create = Omit<z.output<typeof createPartnershipSchema>, "startQualifier" | "endQualifier"> & Partial<Pick<z.output<typeof createPartnershipSchema>, "startQualifier" | "endQualifier">>;
type Update = z.output<typeof updatePartnershipSchema>;
type Delete = z.output<typeof deletePartnershipSchema>;
type TreeTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function insertPartnership(tx: TreeTx, input: Create): Promise<ActionResult> {
  const { treeId, kind } = input;
  if (input.personAId === input.personBId) return { ok: false, message: "Una persona no puede ser su propia pareja." };
  if (!isDateOrderValid(input.startDate, input.endDate)) return { ok: false, message: "La fecha de fin no puede ser anterior a la de inicio." };
  const [personAId, personBId] = [input.personAId, input.personBId].sort();
  const start = historicalDateParts(input.startDate, input.startQualifier ?? "exact");
  const end = historicalDateParts(input.endDate, input.endQualifier ?? "exact");

    const people = await tx.execute(sql`select id from person where tree_id = ${treeId} and id in (${personAId}, ${personBId})`);
    if (people.rows.length !== 2) return { ok: false, message: "Ambas personas deben pertenecer al mismo árbol." };

    // PostgreSQL's NULLS NOT DISTINCT constraint arbitrates simultaneous requests,
    // including two relationships with unknown start dates.
    const inserted = await tx.execute(sql`
      insert into partnership (tree_id, person_a_id, person_b_id, kind,
        start_year, start_month, start_day, start_qualifier,
        end_year, end_month, end_day, end_qualifier, notes)
      values (${treeId}, ${personAId}, ${personBId}, ${kind}::partnership_kind,
        ${start.year}, ${start.month}, ${start.day}, ${start.qualifier}::date_qualifier,
        ${end.year}, ${end.month}, ${end.day}, ${end.qualifier}::date_qualifier, ${input.notes || null})
      on conflict on constraint partnership_pair_kind_start_unique do nothing
      returning id
    `);
    if (!inserted.rows.length) return { ok: false, message: "Esta relación de pareja ya está registrada." };
    return { ok: true };
}

export async function createPartnership(userId: string, input: Create): Promise<ActionResult> {
  return withWritableTree(userId, input.treeId, (tx) => insertPartnership(tx, input));
}

export async function updatePartnership(userId: string, input: Update): Promise<ActionResult<{ personAId: string; personBId: string }>> {
  return withWritableTree<{ ok: true; personAId: string; personBId: string }>(userId, input.treeId, async (tx) => {
    if (!isDateOrderValid(input.startDate, input.endDate)) return { ok: false, message: "La fecha de fin no puede ser anterior a la de inicio." };
    const start = historicalDateParts(input.startDate, input.startQualifier);
    const end = historicalDateParts(input.endDate, input.endQualifier);
    const updated = await tx.execute<{ person_a_id: string; person_b_id: string }>(sql`
      update partnership set kind = ${input.kind}::partnership_kind,
        start_year = ${start.year}, start_month = ${start.month}, start_day = ${start.day}, start_qualifier = ${start.qualifier}::date_qualifier,
        end_year = ${end.year}, end_month = ${end.month}, end_day = ${end.day}, end_qualifier = ${end.qualifier}::date_qualifier
      where tree_id = ${input.treeId} and id = ${input.partnershipId} returning person_a_id, person_b_id
    `);
    if (!updated.rows.length) return { ok: false, message: "La relación ya no existe." };
    return { ok: true, personAId: updated.rows[0].person_a_id, personBId: updated.rows[0].person_b_id };
  });
}

export async function deletePartnership(userId: string, { treeId, partnershipId }: Delete): Promise<ActionResult<{ personAId: string; personBId: string; notes: string | null }>> {
  return withWritableTree<{ ok: true; personAId: string; personBId: string; notes: string | null }>(userId, treeId, async (tx) => {
    const deleted = await tx.execute<{ person_a_id: string; person_b_id: string; notes: string | null }>(sql`
      delete from partnership where tree_id = ${treeId} and id = ${partnershipId} returning person_a_id, person_b_id, notes
    `);
    if (!deleted.rows.length) return { ok: false, message: "La relación ya no existe." };
    return { ok: true, personAId: deleted.rows[0].person_a_id, personBId: deleted.rows[0].person_b_id, notes: deleted.rows[0].notes };
  });
}
