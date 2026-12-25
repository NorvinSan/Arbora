import "server-only";

import { lt } from "drizzle-orm";
import { db } from "@/db";
import { rateLimit, session } from "@/db/schema";

const HOUR = 60 * 60 * 1000;

/** Forgets IP addresses and browsers once they protect nothing. The privacy policy promises this within a day. */
export async function deleteExpiredAccessData(now = new Date()) {
  await db.delete(session).where(lt(session.expiresAt, now));
  await db.delete(rateLimit).where(lt(rateLimit.lastRequest, now.getTime() - 12 * HOUR));
}

export function scheduleAccessDataDeletion() {
  const run = () => void deleteExpiredAccessData().catch((error) => console.error("Access data cleanup failed", error));
  run();
  setInterval(run, HOUR).unref();
}
