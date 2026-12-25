"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { UserRound } from "lucide-react";
import { EmptyState } from "@/components/page-parts";
import { Button } from "@/components/ui/button";

// A client component only because not-found files receive no params.
export default function PersonNotFound() {
  const { treeId } = useParams<{ treeId: string }>();
  return <div className="page-shell py-8 sm:py-12">
    <EmptyState icon={<UserRound />} title="Persona no disponible" action={<div className="flex flex-wrap justify-center gap-2">
      <Button asChild><Link href={`/dashboard/trees/${treeId}`}>Volver al árbol</Link></Button>
      <Button asChild variant="outline"><Link href={`/dashboard/trees/${treeId}/people`}>Ver todas las personas</Link></Button>
    </div>}>Puede que alguien la haya eliminado o que el enlace esté incompleto.</EmptyState>
  </div>;
}
