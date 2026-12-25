import type { Metadata } from "next";
import { PageTransition } from "@/components/page-transition";
import { PeopleDirectory } from "@/components/people-directory";
import { getCouples } from "@/lib/people-directory";
import { requireTree } from "@/lib/tree-access";
import { getAccessiblePeople } from "@/lib/trees";

export const metadata: Metadata = { title: "Personas" };

export default async function PeoplePage({ params }: { params: Promise<{ treeId: string }> }) {
  const { user, tree, canEdit } = await requireTree((await params).treeId);
  const [people, couples] = await Promise.all([getAccessiblePeople(user.id, tree.id), canEdit ? getCouples(tree.id) : []]);
  return <PageTransition><div className="page-shell py-8 sm:py-12">
    <PeopleDirectory key={tree.id} treeId={tree.id} people={people} couples={couples} canEdit={canEdit} />
  </div></PageTransition>;
}
