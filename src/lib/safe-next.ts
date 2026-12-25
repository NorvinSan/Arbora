/** Where to go after signing in. Only our own private pages: anything else falls back to the dashboard. */
export function safeNext(value: unknown): string {
  return typeof value === "string" && value.length <= 500 && /^\/dashboard(?:[/?]|$)/.test(value) && !/[\\\u0000-\u001f]|\/\//.test(value)
    ? value : "/dashboard";
}

/** "/login", carrying the wanted page only when it is not the default one. */
export function withNext(path: "/login" | "/register", next: unknown) {
  const target = safeNext(next);
  return target === "/dashboard" ? path : `${path}?next=${encodeURIComponent(target)}`;
}
