import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "cn";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-4 shrink-0" />{children}</Link>;
}

export function PageHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
    <div className="min-w-0"><h1 className="page-title [overflow-wrap:anywhere]">{title}</h1>{description && <p className="mt-2 max-w-prose text-muted-foreground">{description}</p>}</div>
    {action}
  </header>;
}

export function SectionHeader({ id, title, count, action }: { id?: string; title: ReactNode; count?: number; action?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <h2 id={id} className="section-title">{title}{count !== undefined && <span className="ml-2 font-sans text-base font-normal text-muted-foreground">{count}</span>}</h2>
    {action}
  </div>;
}

/** `inline` is one quiet line inside a section; the default fills an empty page. */
export function EmptyState({ icon, title, children, action, inline = false }: { icon?: ReactNode; title?: ReactNode; children: ReactNode; action?: ReactNode; inline?: boolean }) {
  if (inline) return <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border-strong/50 px-4 py-3 text-sm text-muted-foreground"><span>{children}</span>{action}</div>;
  return <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-12 text-center">
    {icon && <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-tint text-primary [&_svg]:size-7">{icon}</span>}
    {title && <h2 className="section-title">{title}</h2>}
    <div className="text-muted-foreground">{children}</div>
    {action}
  </div>;
}
