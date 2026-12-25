"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { BookOpenText } from "lucide-react";
import { EmptyState } from "@/components/page-parts";
import { Button } from "@/components/ui/button";

export default function StoryNotFound() {
  const { treeId } = useParams<{ treeId: string }>();
  return <div className="page-shell py-8 sm:py-12">
    <EmptyState icon={<BookOpenText />} title="No encontramos esta página" action={<Button asChild><Link href={`/dashboard/trees/${treeId}/stories`}>Ver las historias</Link></Button>}>
      La historia pudo eliminarse, o el enlace no está completo.
    </EmptyState>
  </div>;
}
