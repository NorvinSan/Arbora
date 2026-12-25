import type { ReactNode } from "react";

/** One setting: what it is on the left, how to change it on the right. Rows live inside a `divide-y`. */
export function SettingsRow({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return <section className="grid gap-x-10 gap-y-4 py-8 md:grid-cols-[15rem_minmax(0,1fr)]">
    <div>
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <div className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</div>}
    </div>
    <div className="min-w-0">{children}</div>
  </section>;
}
