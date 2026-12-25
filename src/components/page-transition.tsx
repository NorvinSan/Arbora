import { ViewTransition, type ReactNode } from "react";

/** Fades one page into the next. Goes in each page, not in layouts, which stay in place. Saving never triggers it. */
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page" exit="page" default="none">{children}</ViewTransition>;
}
