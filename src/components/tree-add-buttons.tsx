"use client";

import { Plus, X } from "lucide-react";
import { useStore, ViewportPortal } from "@xyflow/react";
import { relativeLabels } from "@/components/tree-relative-editor";
import type { Family, RelativeKind } from "@/components/tree-family";
import { NODE_HEIGHT, NODE_WIDTH, PARTNER_GAP, type FamilyGraph } from "@/lib/family-graph";

/** "+" around the selected card, where the new person will appear. Same size on screen at any zoom. */
export function TreeAddButtons({ graph, personId, name, family, hint, onAdd, onDismissHint }: {
  graph: FamilyGraph; personId: string; name: string; family: Family; hint: boolean; onAdd: (kind: RelativeKind) => void; onDismissHint: () => void;
}) {
  const zoom = useStore((state) => state.transform[2]);
  const card = graph.nodes.find((node) => node.id === personId)?.position;
  if (!card || zoom < 0.36) return null;
  const taken = graph.nodes.some(({ position }) => position.y === card.y && position.x > card.x && position.x - card.x <= NODE_WIDTH + PARTNER_GAP);
  // `push` moves the button outwards in screen pixels, clear of the text on the card.
  const spots: { kind: RelativeKind; x: number; y: number; push: string }[] = [
    ...(family.parents.length < 2 ? [{ kind: "parent" as const, x: NODE_WIDTH / 2, y: 0, push: "-top-2" }] : []),
    { kind: "partner", x: taken ? 0 : NODE_WIDTH, y: NODE_HEIGHT / 2, push: taken ? "-left-2" : "left-2" },
    { kind: "child", x: NODE_WIDTH / 2, y: NODE_HEIGHT, push: "top-3" },
  ];
  const at = (x: number, y: number) => ({ transform: `translate(${card.x + x}px, ${card.y + y}px) scale(${1 / zoom})` });
  return <ViewportPortal>
    {spots.map(({ kind, x, y, push }) => <div key={kind} className="pointer-events-none absolute top-0 left-0 z-[1100] size-0" style={at(x, y)}>
      <button type="button" aria-label={`Agregar ${relativeLabels[kind]} de ${name}`} title={`Agregar ${relativeLabels[kind]}`} onClick={() => onAdd(kind)}
        className={`${push} nopan pointer-events-auto absolute grid size-9 -translate-1/2 animate-in place-items-center rounded-full border-2 border-canvas bg-primary text-primary-foreground shadow-float transition-[background-color,scale] duration-150 zoom-in-50 hover:scale-110 hover:bg-primary-hover pointer-coarse:size-11`}>
        <Plus aria-hidden="true" className="size-4.5" strokeWidth={2.5} />
      </button>
    </div>)}
    {hint && <div className="pointer-events-none absolute top-0 left-0 z-[1100] size-0" style={at(NODE_WIDTH / 2, NODE_HEIGHT)}>
      <div role="note" className="nopan pointer-events-auto absolute top-11 flex w-72 -translate-x-1/2 cursor-default items-start gap-1 rounded-xl bg-ink py-1.5 pr-1.5 pl-4 text-sm text-on-ink shadow-float">
        <p className="flex-1 py-1.5">Toca un <span className="font-semibold">+</span> para agregar a su madre o padre, su pareja o sus hijos.</p>
        <button type="button" aria-label="Cerrar consejo" onClick={onDismissHint} className="grid size-9 shrink-0 place-items-center rounded-lg outline-on-ink hover:bg-ink-raised pointer-coarse:size-11"><X aria-hidden="true" className="size-4" /></button>
      </div>
    </div>}
  </ViewportPortal>;
}
