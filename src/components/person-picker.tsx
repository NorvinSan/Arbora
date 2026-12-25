"use client";

import { useId, useMemo, useRef, useState, type MouseEvent } from "react";
import { Check, Search } from "lucide-react";
import { cn } from "cn";
import { PersonPortrait } from "@/components/person-portrait";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { foldText, searchableName } from "@/lib/fold-text";
import { personSummary, type LifeStatus, type WhereaboutsStatus } from "@/lib/labels";

export type PickablePerson = {
  id: string; displayName: string; lifeStatus: LifeStatus; whereaboutsStatus: WhereaboutsStatus;
  otherNames?: string | null; profileMediaId?: string | null; birthYear?: number | null; deathYear?: number | null;
};

/**
 * Choose relatives by face and years. `multiple` toggles; otherwise picking one replaces the choice
 * and folds the list into the chosen person with "Cambiar".
 */
export function PersonPicker({ treeId, people, value, onChange, label, multiple = false, disabled, error }: {
  treeId: string; people: PickablePerson[]; value: string[]; onChange: (ids: string[]) => void;
  label: string; multiple?: boolean; disabled?: boolean; error?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  // People already chosen lead the list, but only when it is (re)built: a row must not jump away as it is clicked.
  const [leading, setLeading] = useState(value);
  const [browsing, setBrowsing] = useState(value.length === 0);
  const changeButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const folded = useMemo(() => people.map((person) => ({ person, name: searchableName(person) })), [people]);
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const matches = folded.filter(({ name }) => words.every((word) => name.includes(word))).map(({ person }) => person);
  // Large trees: show a page and let the search narrow it.
  const shown = [...matches.filter((person) => leading.includes(person.id)), ...matches.filter((person) => !leading.includes(person.id))].slice(0, 40);
  const chosen = !multiple && !browsing ? people.find((person) => person.id === value[0]) : undefined;

  function search(text: string) { setQuery(text); setLeading(value); }

  // A click settles the choice and folds the list; arrow keys only move through it.
  function settle(event: MouseEvent, personId: string) {
    if (multiple || disabled || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    onChange([personId]);
    search("");
    setBrowsing(false);
    requestAnimationFrame(() => changeButton.current?.focus({ preventScroll: true }));
  }

  function browse() {
    setBrowsing(true);
    setLeading(value);
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>("input:checked")?.focus());
  }

  return <fieldset disabled={disabled} className="min-w-0 space-y-2">
    <legend className="mb-1.5 text-sm font-medium">{label}{multiple && value.length > 0 && <span className="ml-2 font-normal text-muted-foreground">{value.length} {value.length === 1 ? "elegida" : "elegidas"}</span>}</legend>
    {chosen ? <div className="flex min-h-15 items-center gap-3 rounded-xl border border-primary/40 bg-tint py-1.5 pr-1.5 pl-3">
      <Face treeId={treeId} person={chosen} chosen />
      <Button ref={changeButton} type="button" variant="ghost" size="sm" onClick={browse}>Cambiar<span className="sr-only"> a {chosen.displayName}</span></Button>
    </div> : <>
      {people.length > 6 && <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
        <Input type="search" aria-label={`Buscar en: ${label}`} placeholder="Buscar por nombre" className="pl-9" value={query} onChange={(event) => search(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /></div>}
      <div ref={list} className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-xl border p-1 sm:grid-cols-2">
        {shown.map((person) => {
          const checked = value.includes(person.id);
          return <label key={person.id} onClick={(event) => settle(event, person.id)} className={cn("relative flex min-h-13 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring", checked && "bg-tint hover:bg-tint")}>
            <input type={multiple ? "checkbox" : "radio"} name={`${id}-person`} className="sr-only" checked={checked}
              onChange={() => onChange(multiple ? (checked ? value.filter((item) => item !== person.id) : [...value, person.id]) : [person.id])} />
            <Face treeId={treeId} person={person} chosen={checked} />
            {checked && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
          </label>;
        })}
        {shown.length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground sm:col-span-2">{people.length ? "Nadie coincide con esa búsqueda." : "Aún no hay personas en este árbol."}</p>}
      </div>
      {matches.length > shown.length && <p className="text-sm text-muted-foreground">Mostrando {shown.length} de {matches.length}. Busca por nombre para ver más.</p>}
    </>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </fieldset>;
}

function Face({ treeId, person, chosen = false }: { treeId: string; person: PickablePerson; chosen?: boolean }) {
  return <>
    <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className={cn("size-9", chosen && "bg-surface")} />
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{person.displayName}</span><span className="block truncate text-sm text-muted-foreground">{personSummary(person)}</span></span>
  </>;
}
