"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function StoriesError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <div role="alert" className="page-shell flex flex-col items-start gap-4 py-12 sm:py-20">
    <h1 className="page-title">No pudimos abrir las historias</h1>
    <p className="text-muted-foreground">Siguen guardadas. Comprueba la conexión e inténtalo de nuevo.</p>
    <Button type="button" onClick={() => retry()}>Volver a intentarlo</Button>
  </div>;
}
