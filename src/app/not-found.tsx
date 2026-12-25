import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return <main className="page-shell flex min-h-dvh flex-col py-6">
    <Brand href="/" label="Arbora, inicio" className="w-fit" />
    <div className="my-auto max-w-lg space-y-5 py-16">
      <h1 className="page-title">Esta rama no lleva a ninguna parte.</h1>
      <p className="text-muted-foreground">La página no existe o cambió de dirección.</p>
      <Button asChild><Link href="/dashboard">Ir a mis árboles</Link></Button>
    </div>
  </main>;
}
