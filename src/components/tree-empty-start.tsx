"use client";

import { useState } from "react";
import { AddPersonForm } from "@/components/add-person-form";

export function TreeEmptyStart({ treeId, guided }: { treeId: string; guided: boolean }) {
  const [guide, setGuide] = useState(guided);

  function toggleGuide(next: boolean) {
    setGuide(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("guide", "1");
    else url.searchParams.delete("guide");
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  return <div className="space-y-5">
    <div className="soft-panel border-dashed p-5 sm:p-7">
      <h3 className="font-heading text-xl text-[#193d2b]">{guide ? "Paso 2 · Empieza por una persona" : "Empieza a construir tu familia"}</h3>
      <p className="mt-2 text-sm leading-6 text-[#607266]">Añade a alguien que conozcas, por ejemplo tú. Después selecciona su tarjeta en el árbol para agregar progenitores, hijos o parejas; cada vínculo se dibujará automáticamente.</p>
      <button type="button" className="text-link mt-3 text-sm" onClick={() => toggleGuide(!guide)}>{guide ? "Omitir guía" : "Retomar guía"}</button>
    </div>
    <div className="max-w-xl"><AddPersonForm treeId={treeId} first guide={guide} /></div>
  </div>;
}
