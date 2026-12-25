import Link from "next/link";
import { Network } from "lucide-react";
import { Brand } from "@/components/brand";
import { EmptyState } from "@/components/page-parts";
import { Button } from "@/components/ui/button";

// Thrown by the tree layout, so it renders without the tree's own bar.
export default function TreeNotFound() {
  return <main className="page-shell py-6">
    <Brand href="/dashboard" label="Arbora, mis árboles" />
    <EmptyState icon={<Network />} title="Árbol no disponible" action={<Button asChild><Link href="/dashboard">Volver a mis árboles</Link></Button>}>
      No existe o no tienes acceso a él.
    </EmptyState>
  </main>;
}
