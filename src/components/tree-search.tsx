"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { PersonPortrait } from "@/components/person-portrait";
import type { FamilyPerson } from "@/lib/family-graph";
import { foldText, searchableName } from "@/lib/fold-text";
import { personSummary } from "@/lib/labels";

const LIMIT = 30;

/** Finds somebody among the people already on the canvas. The list floats, so the tree never moves while typing. */
export function TreeSearch({ treeId, people, onPick, className }: { treeId: string; people: FamilyPerson[]; onPick: (id: string) => void; className?: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const folded = useMemo(() => people.map((person) => ({ person, name: searchableName(person) })), [people]);
  const text = foldText(query);
  const matches = useMemo(() => {
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    // Names that begin with what was typed come first.
    return folded.filter(({ name }) => words.every((word) => name.includes(word)))
      .sort((a, b) => Number(b.name.startsWith(text)) - Number(a.name.startsWith(text)) || a.name.localeCompare(b.name)).map(({ person }) => person);
  }, [folded, text]);
  const shown = matches.slice(0, LIMIT), expanded = open && text !== "";

  function pick(person: FamilyPerson) { setQuery(""); setOpen(false); input.current?.blur(); onPick(person.id); }
  function move(next: number) {
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  return <div className={cn("relative", className)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <div className="floating relative flex items-center focus-within:outline-2 focus-within:outline-ring">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
      <input ref={input} type="text" role="combobox" aria-label="Buscar familiares en este árbol" aria-expanded={expanded} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={expanded && shown[active] ? `${id}-${active}` : undefined}
        autoComplete="off" spellCheck={false} enterKeyHint="search" placeholder="Buscar en la familia" value={query}
        className="h-11 w-full min-w-0 rounded-xl bg-transparent pr-11 pl-10 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }} onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) { event.preventDefault(); event.stopPropagation(); setQuery(""); }
          if (!expanded || !shown.length || event.nativeEvent.isComposing) return;
          if (event.key === "ArrowDown") { event.preventDefault(); move((active + 1) % shown.length); }
          if (event.key === "ArrowUp") { event.preventDefault(); move((active - 1 + shown.length) % shown.length); }
          if (event.key === "Enter") { event.preventDefault(); pick(shown[active]); }
        }} />
      {query && <button type="button" aria-label="Borrar búsqueda" className="absolute right-0 grid size-11 place-items-center rounded-xl text-muted-foreground hover:text-foreground" onClick={() => { setQuery(""); input.current?.focus(); }}><X aria-hidden="true" className="size-4" /></button>}
    </div>
    <div className={cn("floating absolute inset-x-0 top-[calc(100%+0.5rem)] overflow-hidden", !expanded && "hidden")}>
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Familiares encontrados" className="max-h-[min(22rem,45dvh)] overflow-y-auto overscroll-contain p-1 empty:hidden">
        {expanded && shown.map((person, index) => <li key={person.id} id={`${id}-${index}`} role="option" aria-selected={index === active}
          className={cn("flex min-h-13 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5", index === active && "bg-tint")}
          onPointerMove={() => setActive(index)} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(person)}>
          <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-10" />
          <span className="min-w-0"><span className="line-clamp-2 leading-tight font-medium [overflow-wrap:anywhere] sm:text-sm">{person.displayName}</span><span className="block truncate text-sm text-muted-foreground">{personSummary(person)}</span></span>
        </li>)}
      </ul>
      <p role="status" className={cn("px-3 py-3 text-sm text-muted-foreground", matches.length > 0 && matches.length <= LIMIT && "sr-only", matches.length > LIMIT && "border-t")}>
        {!expanded ? "" : !matches.length ? "Nadie coincide con esa búsqueda." : matches.length > LIMIT ? `Se muestran ${LIMIT} de ${matches.length}. Escribe algo más del nombre.` : `${matches.length} ${matches.length === 1 ? "persona" : "personas"}`}
      </p>
    </div>
  </div>;
}
