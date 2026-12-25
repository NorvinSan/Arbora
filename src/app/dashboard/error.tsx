"use client";

import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

// Replaces the area's own bar and <main>, so it brings both.
export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  return <main className="page-shell flex min-h-dvh flex-col py-6">
    <Brand href="/dashboard" label="Arbora, mis árboles" className="w-fit" />
    <div role="alert" className="my-auto max-w-lg space-y-5 py-16">
      <h1 className="page-title">No pudimos cargar esta página.</h1>
      <p className="text-muted-foreground">Tus datos siguen guardados. Puede ser la conexión o un fallo nuestro: prueba otra vez en un momento.</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => retry()}>Reintentar</Button>
        <Button asChild variant="outline"><Link href="/dashboard">Ir a mis árboles</Link></Button>
      </div>
    </div>
  </main>;
}
