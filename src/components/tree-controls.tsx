"use client";

import { Info, Maximize, Minus, Plus } from "lucide-react";
import { useStore } from "@xyflow/react";
import { cn } from "cn";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { edgeStyles } from "@/components/tree-card";
import { plural } from "@/lib/plural";
import { MAX_GENERATIONS, type BranchMode } from "@/lib/tree-exploration-options";

const modes: { value: BranchMode | null; label: string }[] = [
  { value: null, label: "Todo" }, { value: "ancestors", label: "Ascendientes" }, { value: "descendants", label: "Descendientes" },
];

export function TreeBranchControl({ name, mode, generations, status, quiet, failed, onMode, onGenerations, onRetry, className }: {
  name: string; mode: BranchMode | null; generations: number; status: string; quiet: boolean; failed: boolean;
  onMode: (mode: BranchMode | null) => void; onGenerations: (generations: number) => void; onRetry: () => void; className?: string;
}) {
  return <div className={cn("floating flex max-w-full flex-wrap items-center gap-x-1 p-1", className)}>
    <div role="group" aria-label={`Qué mostrar de la familia de ${name}`} className="flex max-sm:w-full">
      {modes.map(({ value, label }) => <button key={label} type="button" aria-pressed={mode === value} onClick={() => onMode(value)}
        className="h-9 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-tint aria-pressed:text-foreground max-sm:flex-1 max-sm:px-1.5 pointer-coarse:h-11">{label}</button>)}
    </div>
    {mode && <div role="group" aria-label="Generaciones" className="flex items-center max-sm:w-full max-sm:justify-between max-sm:border-t sm:border-l sm:pl-1">
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Una generación menos" disabled={generations <= 1} onClick={() => onGenerations(generations - 1)}><Minus aria-hidden="true" /></Button>
      <output className="min-w-28 text-center text-sm tabular-nums">{plural(generations, "generación", "generaciones")}</output>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Una generación más" disabled={generations >= MAX_GENERATIONS} onClick={() => onGenerations(generations + 1)}><Plus aria-hidden="true" /></Button>
    </div>}
    <p role="status" className={cn("px-3 text-sm text-muted-foreground", quiet ? "sr-only" : "w-0 min-w-full py-1.5")}>
      {status}{failed && <button type="button" className="text-link ml-2" onClick={onRetry}>Reintentar</button>}
    </p>
  </div>;
}

const legend: { kind: keyof typeof edgeStyles; label: string }[] = [
  { kind: "biological", label: "Madre o padre" }, { kind: "adoptive", label: "Adopción" },
  { kind: "other", label: "Vínculo no especificado" }, { kind: "partner", label: "Pareja" },
];

export function TreeZoomControl({ canEdit, minZoom, maxZoom, onZoom, onFit, className }: {
  canEdit: boolean; minZoom: number; maxZoom: number; onZoom: (factor: number) => void; onFit: () => void; className?: string;
}) {
  const nearest = useStore((state) => state.transform[2] >= maxZoom - 0.001), farthest = useStore((state) => state.transform[2] <= minZoom + 0.001);
  return <div role="group" aria-label="Vista del árbol" className={cn("floating flex p-1", className)}>
    <Button type="button" variant="ghost" size="icon-sm" aria-label="Alejar" title="Alejar" disabled={farthest} onClick={() => onZoom(1 / 1.35)}><Minus aria-hidden="true" /></Button>
    <Button type="button" variant="ghost" size="icon-sm" aria-label="Acercar" title="Acercar" disabled={nearest} onClick={() => onZoom(1.35)}><Plus aria-hidden="true" /></Button>
    <Button type="button" variant="ghost" size="icon-sm" aria-label="Ver todo el árbol" title="Ver todo el árbol" onClick={onFit}><Maximize aria-hidden="true" /></Button>
    <Popover.Root>
      <Popover.Trigger asChild><Button type="button" variant="ghost" size="icon-sm" aria-label="Qué significan las líneas" title="Qué significan las líneas"><Info aria-hidden="true" /></Button></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="end" sideOffset={12} collisionPadding={12} aria-label="Qué significan las líneas" className="floating z-30 w-72 space-y-4 rounded-2xl p-4 text-sm">
          <ul className="space-y-2.5">
            {legend.map(({ kind, label }) => <li key={kind} className="flex items-center gap-3">
              <svg aria-hidden="true" width="44" height="4" className="shrink-0"><path d="M0 2H44" strokeWidth="2.5" stroke={edgeStyles[kind].stroke} strokeDasharray={"dash" in edgeStyles[kind] ? (edgeStyles[kind] as { dash: number[] }).dash.join(" ") : undefined} /></svg>{label}
            </li>)}
          </ul>
          <p className="border-t pt-3 text-muted-foreground max-md:hidden">Con el teclado: flechas para ir de un familiar a otro, Enter para abrir su ficha y Escape para cerrarla.</p>
          {!canEdit && <p className="border-t pt-3 text-muted-foreground">Tienes acceso de lectura a este árbol.</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
