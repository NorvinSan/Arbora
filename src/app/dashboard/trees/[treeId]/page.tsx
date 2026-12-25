import { notFound } from "next/navigation";
import { FamilyTreeCanvas } from "@/components/family-tree-canvas";
import { PageTransition } from "@/components/page-transition";
import { requireTree } from "@/lib/tree-access";
import { getAccessibleTreeGraph } from "@/lib/tree-graph-data";

export default async function TreePage({ params }: { params: Promise<{ treeId: string }> }) {
  const { user, tree, canEdit } = await requireTree((await params).treeId);
  const graph = await getAccessibleTreeGraph(user.id, tree.id);
  if (!graph) notFound();
  return <PageTransition><>
    <h1 className="sr-only">{tree.name}</h1>
    <FamilyTreeCanvas key={tree.id} treeId={tree.id} data={graph} canEdit={canEdit} />
  </></PageTransition>;
}
