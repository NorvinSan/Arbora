"use client";

import { useEffect, useRef, type RefObject } from "react";
import Link from "next/link";
import { ChevronUp, Plus, X } from "lucide-react";
import { cn } from "cn";
import { PersonPortrait } from "@/components/person-portrait";
import type { Family, Relative, RelativeKind } from "@/components/tree-family";
import { Button } from "@/components/ui/button";
import type { FamilyPerson } from "@/lib/family-graph";
import { lifeYears, personSummary } from "@/lib/labels";
import { prefersStillness } from "@/lib/motion";

const additions: { kind: RelativeKind; label: string }[] = [{ kind: "parent", label: "Madre o padre" }, { kind: "partner", label: "Pareja" }, { kind: "child", label: "Hijo o hija" }];

/**
 * The selected person. A floating panel beside the tree on desktop; on phones a sheet that peeks
 * and can be pulled up. It never blocks the canvas, so it is a region and not a dialog.
 */
export function TreePersonPanel({ treeId, person, family, canEdit, profileHref, headingRef, expanded, onExpandedChange, onSelect, onAdd, onClose, onLeave }: {
  treeId: string; person: FamilyPerson; family: Family; canEdit: boolean; profileHref: string; headingRef: RefObject<HTMLHeadingElement | null>;
  /** Phones only: whether the sheet is pulled up. */
  expanded: boolean; onExpandedChange: (expanded: boolean) => void;
  onSelect: (id: string) => void; onAdd: (kind: RelativeKind) => void; onClose: () => void; onLeave: () => void;
}) {
  const root = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null), shown = useRef(person.id), dragFrom = useRef<number | null>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
    if (shown.current === person.id) return;
    shown.current = person.id;
    // The panel stays; only what it says about somebody arrives.
    if (!prefersStillness()) for (const part of root.current?.querySelectorAll("[data-turns]") ?? []) part.animate([{ opacity: 0, translate: "0 0.5rem" }, { opacity: 1, translate: "0 0" }], { duration: 260, easing: "ease-out" });
  }, [person.id]);
  const groups: { title: string; people: Relative[] }[] = [
    { title: family.parents.length === 1 ? "Madre o padre" : "Madres y padres", people: family.parents },
    { title: family.partners.length === 1 ? "Pareja" : "Parejas", people: family.partners },
    { title: "Hijas e hijos", people: family.children },
  ];
  const alone = groups.every((group) => !group.people.length);

  return <aside ref={root} aria-label={`Ficha de ${person.displayName}`} className={cn(
    "absolute z-20 flex flex-col border bg-surface shadow-float animate-in fade-in-0 duration-200",
    "max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-3xl max-md:border-x-0 max-md:border-b-0 max-md:slide-in-from-bottom-6 max-md:pb-3",
    "md:top-4 md:right-4 md:max-h-[calc(100%-2rem)] md:w-95 md:rounded-2xl md:slide-in-from-right-4", expanded && "max-md:max-h-[78%]",
  )}>
    <div className="touch-none md:hidden" onPointerDown={(event) => { dragFrom.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerUp={(event) => {
        const moved = dragFrom.current === null ? 0 : event.clientY - dragFrom.current;
        dragFrom.current = null;
        if (moved < -24) onExpandedChange(true); else if (moved > 24) { if (expanded) onExpandedChange(false); else onClose(); } else onExpandedChange(!expanded);
      }}><span aria-hidden="true" className="mx-auto block h-5 w-10 pt-2"><span className="block h-1 rounded-full bg-border-strong/50" /></span></div>

    <div data-turns className="flex items-start gap-3.5 px-4 md:gap-4 md:p-5 md:pb-4">
      <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="travelling-portrait size-14 md:size-20" sizes="80px" />
      <div className="min-w-0 flex-1 self-center">
        <h2 ref={headingRef} tabIndex={-1} className={cn("font-heading text-xl leading-tight font-medium tracking-[-0.01em] outline-none [overflow-wrap:anywhere]", person.displayName.length > 45 ? "md:text-xl" : "md:text-2xl", !expanded && "max-md:line-clamp-2")}>{person.displayName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{personSummary(person)}</p>
      </div>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar ficha" className="-mt-1 -mr-1.5 max-md:-mr-1" onClick={onClose}><X aria-hidden="true" /></Button>
    </div>

    <div className="flex gap-2 px-4 pt-3 md:px-5 md:pt-0 md:pb-5">
      <Button asChild className="flex-1"><Link href={profileHref} prefetch onClick={onLeave}>Ver perfil</Link></Button>
      <Button type="button" variant="outline" className="flex-1 md:hidden" aria-expanded={expanded} aria-controls="ficha-familia" onClick={() => onExpandedChange(!expanded)}>
        {canEdit ? "Familia y agregar" : "Su familia"}<ChevronUp aria-hidden="true" className={cn("transition-transform", expanded && "rotate-180")} />
      </Button>
    </div>

    <div ref={scroller} data-turns id="ficha-familia" className={cn("min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain border-t px-4 pt-4 pb-3 max-md:mt-4 md:px-5 md:pb-5", !expanded && "max-md:hidden")}>
      {groups.map(({ title, people }) => people.length > 0 && <section key={title} aria-label={title}>
        <h3 className="mb-1 text-sm text-muted-foreground">{title}</h3>
        <ul className="-mx-2">{people.map(({ person: relative, relationType }) => {
          const note = [lifeYears(relative), relationType === "adoptive" ? "Adopción" : relationType === "other" ? "Vínculo no especificado" : ""].filter(Boolean).join(" · ");
          return <li key={relative.id}><button type="button" onClick={() => onSelect(relative.id)} className="flex min-h-13 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-muted">
            <PersonPortrait treeId={treeId} mediaId={relative.profileMediaId} name={relative.displayName} className="size-10" />
            <span className="min-w-0"><span className="line-clamp-2 leading-tight font-medium [overflow-wrap:anywhere]">{relative.displayName}</span>{note && <span className="block text-sm text-muted-foreground">{note}</span>}</span>
          </button></li>;
        })}</ul>
      </section>)}
      {alone && <p className="text-sm text-muted-foreground">Todavía no está unida a nadie de este árbol.</p>}
      {canEdit && <section aria-label="Agregar familiar" className={cn(!alone && "border-t pt-4")}>
        <h3 className="mb-2 text-sm text-muted-foreground">Agregar</h3>
        <div className="flex flex-wrap gap-2">{additions.map(({ kind, label }) => <Button key={kind} type="button" size="sm" variant="outline" onClick={() => onAdd(kind)}><Plus aria-hidden="true" />{label}</Button>)}</div>
      </section>}
    </div>
  </aside>;
}
