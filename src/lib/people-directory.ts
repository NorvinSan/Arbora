import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { partnership } from "@/db/app-schema";

/** Who is a couple with whom. Call after checking access to the tree. */
export async function getCouples(treeId: string) {
  const rows = await db.select({ a: partnership.personAId, b: partnership.personBId }).from(partnership).where(eq(partnership.treeId, treeId));
  return rows.map(({ a, b }): [string, string] => [a, b]);
}
