"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

/** Downloads the tree as GEDCOM. The page around it explains what the file contains. */
export function TreeExport({ treeId }: { treeId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/trees/${treeId}/export`, { method: "POST", cache: "no-store" });
      if (!response.ok) {
        const { message } = await response.json().catch(() => ({ message: "" })) as { message?: string };
        return setError(message || "No se pudo exportar el árbol. Inténtalo de nuevo.");
      }
      const name = response.headers.get("Content-Disposition")?.match(/filename="([a-z0-9-]+\.ged)"/)?.[1] ?? "arbol.ged";
      const url = URL.createObjectURL(await response.blob());
      const anchor = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(anchor);
      anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast(`Descargaste ${name}.`);
    } catch { setError("No se pudo conectar con el servidor. Inténtalo de nuevo."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-3">
    <Button type="button" variant="outline" disabled={busy} onClick={() => void download()}><Download aria-hidden="true" /> {busy ? "Preparando el archivo…" : "Descargar .ged"}</Button>
    <FormError>{error}</FormError>
  </div>;
}
