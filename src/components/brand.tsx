import Link from "next/link";
import { cn } from "cn";

/** Three generations growing from one root. */
export function BrandMark({ className }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} fill="none">
    <rect width="32" height="32" rx="9" fill="var(--ink)" />
    <path d="M16 25v-7m0 0c0-4-6-3-6-7.5M16 18c0-4 6-3 6-7.5" stroke="var(--on-ink)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="10" cy="9" r="2.6" fill="var(--on-ink)" /><circle cx="22" cy="9" r="2.6" fill="var(--on-ink)" />
    <circle cx="16" cy="24.5" r="2.6" fill="#e59a6f" />
  </svg>;
}

export function Brand({ href, label, className, compact = false }: { href: string; label: string; className?: string; compact?: boolean }) {
  return <Link href={href} aria-label={label} className={cn("inline-flex min-h-11 items-center gap-2.5 rounded-lg font-heading text-[1.4rem] font-semibold tracking-tight", className)}>
    <BrandMark /><span className={compact ? "max-sm:hidden" : undefined}>Arbora</span>
  </Link>;
}
