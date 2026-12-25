import type { Metadata } from "next";
import { AppBar } from "@/components/app-bar";
import { requireTree } from "@/lib/tree-access";

type Props = { params: Promise<{ treeId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tree } = await requireTree((await params).treeId);
  return { title: { default: tree.name, template: `%s · ${tree.name} · Arbora` } };
}

// Pages own their width: the tree is full-bleed, the rest use .page-shell.
export default async function TreeLayout({ children, params }: Readonly<Props & { children: React.ReactNode }>) {
  const { user, tree } = await requireTree((await params).treeId);
  return <>
    <AppBar user={user} tree={{ id: tree.id, name: tree.name }} />
    <main id="contenido" tabIndex={-1} className="pb-(--tabbar) outline-none">{children}</main>
  </>;
}
