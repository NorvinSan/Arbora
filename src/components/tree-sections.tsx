"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Network, Settings2, UsersRound } from "lucide-react";
import { cn } from "cn";

/** The four places inside a tree: centred tabs on desktop, a bottom tab bar on phones. */
export function TreeSections({ treeId }: { treeId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/trees/${treeId}`;
  const sections = [
    { href: base, label: "Árbol", icon: Network, active: pathname === base },
    { href: `${base}/people`, label: "Personas", icon: UsersRound, active: pathname.startsWith(`${base}/people`) },
    { href: `${base}/stories`, label: "Historias", icon: BookOpenText, active: pathname.startsWith(`${base}/stories`) },
    { href: `${base}/settings`, label: "Ajustes", icon: Settings2, active: pathname.startsWith(`${base}/settings`) },
  ];
  return <nav data-tabbar aria-label="Secciones del árbol" className="max-md:[view-transition-name:tab-bar] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:border-t max-md:bg-surface max-md:pb-[env(safe-area-inset-bottom)]">
    <ul className="flex md:gap-1">
      {sections.map(({ href, label, icon: Icon, active }) => <li key={href} className="max-md:flex-1">
        <Link href={href} aria-current={active ? "page" : undefined}
          className={cn("flex items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground max-md:h-14 max-md:flex-col max-md:gap-0.5 max-md:text-xs md:h-9 md:px-3 md:hover:bg-muted",
            active && "text-primary hover:text-primary md:bg-tint md:text-foreground md:hover:bg-tint")}>
          <Icon aria-hidden="true" className="size-5 md:size-4" />{label}
        </Link>
      </li>)}
    </ul>
  </nav>;
}
