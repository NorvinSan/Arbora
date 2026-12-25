import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAuthConfigured } from "@/lib/auth-config";
import { REQUEST_PATH_HEADER } from "@/lib/request-path";
import { withNext } from "@/lib/safe-next";

export const getCurrentSession = cache(async () => {
  if (!isAuthConfigured()) {
    return null;
  }

  const { auth } = await import("@/lib/auth");
  return auth.api.getSession({ headers: await headers() });
});

export async function requireSession() {
  const session = await getCurrentSession();
  if (!session) redirect(withNext("/login", (await headers()).get(REQUEST_PATH_HEADER)));
  return session;
}
