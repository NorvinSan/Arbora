import { NextResponse, type NextRequest } from "next/server";
import { REQUEST_PATH_HEADER } from "@/lib/request-path";

/**
 * Layouts cannot read the URL, so this hands it to requireSession, which needs it to
 * bring people back after signing in. It decides nothing about access.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(REQUEST_PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Server actions are left alone: they never redirect here and may carry a whole file.
  matcher: [{ source: "/dashboard/:path*", missing: [{ type: "header", key: "next-action" }] }],
};
