import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/db";

export type TreeContents = { people: number; photos: number; documents: number; stories: number };

/** What a tree holds, for saying exactly what deleting it destroys. Call after checking access. */
export async function getTreeContents(treeId: string): Promise<TreeContents> {
  const { rows: [contents] } = await db.execute<TreeContents>(sql`select
    (select count(*)::int from person where tree_id = ${treeId}) as people,
    (select count(*)::int from media where tree_id = ${treeId} and kind = 'photo') as photos,
    (select count(*)::int from media where tree_id = ${treeId} and kind = 'document') as documents,
    (select count(*)::int from family_story where tree_id = ${treeId}) as stories`);
  return contents;
}
