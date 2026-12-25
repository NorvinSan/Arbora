import Link from "next/link";
import { Brand, BrandMark } from "@/components/brand";
import { TreeSections } from "@/components/tree-sections";
import { UserMenu } from "@/components/user-menu";

export function AppBar({ user, tree }: { user: { name: string; email: string }; tree?: { id: string; name: string } }) {
  return <>
    <a href="#contenido" className="fixed top-2 left-2 z-[80] -translate-y-20 rounded-lg bg-ink px-4 py-3 text-sm font-medium text-on-ink focus:translate-y-0">Saltar al contenido</a>
    <header className="[view-transition-name:app-bar] sticky top-0 z-40 h-(--bar) border-b bg-surface">
      <div className="flex h-full items-center gap-2 px-3 sm:px-5">
        {tree ? <div className="flex min-w-0 flex-1 items-center gap-1 md:basis-0">
          <Link href="/dashboard" aria-label="Mis árboles" title="Mis árboles" className="grid size-11 shrink-0 place-items-center rounded-lg"><BrandMark /></Link>
          <span aria-hidden="true" className="text-border-strong/60">/</span>
          <Link href={`/dashboard/trees/${tree.id}`} className="min-w-0 truncate rounded-lg px-2 py-2 font-heading text-lg leading-tight font-medium">{tree.name}</Link>
        </div> : <Brand href="/dashboard" label="Arbora, mis árboles" className="mr-auto px-1" />}
        {tree && <TreeSections treeId={tree.id} />}
        <div className="flex justify-end md:flex-1 md:basis-0"><UserMenu name={user.name} email={user.email} /></div>
      </div>
    </header>
  </>;
}
