"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Link2, Network, Search, UserPlus, UsersRound } from "lucide-react";
import { cn } from "cn";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { AddPersonDialog } from "@/components/people-add-dialog";
import { Choices } from "@/components/people-choices";
import { LinkPeopleDialog } from "@/components/people-link-dialog";
import type { PickablePerson } from "@/components/person-picker";
import { PersonPortrait } from "@/components/person-portrait";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { foldText, searchableName } from "@/lib/fold-text";
import { personSummary } from "@/lib/labels";

type Filter = "all" | "living" | "deceased" | "missing";
type Sort = "name" | "birth";

// `param` is what the address shows.
const filters: { value: Filter; param: string; label: string; includes: (person: PickablePerson) => boolean }[] = [
  { value: "all", param: "", label: "Todas", includes: () => true },
  { value: "living", param: "viven", label: "Viven", includes: (person) => person.lifeStatus === "living" },
  { value: "deceased", param: "fallecieron", label: "Fallecieron", includes: (person) => person.lifeStatus === "deceased" },
  { value: "missing", param: "paradero", label: "Paradero desconocido", includes: (person) => person.whereaboutsStatus === "missing" },
];
const byName = new Intl.Collator("es", { sensitivity: "base", numeric: true });

const GALLERY = 24; // Up to here every face fits large; beyond it, a grouped list.
const PAGE = 60;
// How far a list was opened, so Back finds the same height to scroll to.
let remembered = { key: "", count: PAGE };

function setParam(name: string, value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

function groupOf(person: PickablePerson, sort: Sort) {
  if (sort === "birth") {
    if (!person.birthYear) return { label: "Sin año de nacimiento", short: "Sin año" };
    const decade = String(Math.floor(person.birthYear / 10) * 10);
    return { label: `Década de ${decade}`, short: decade };
  }
  const letter = foldText(person.displayName).charAt(0).toUpperCase();
  const label = /\p{L}/u.test(letter) ? letter : "#";
  return { label, short: label };
}

export function PeopleDirectory({ treeId, people, couples, canEdit }: {
  treeId: string; people: PickablePerson[]; couples: [string, string][]; canEdit: boolean;
}) {
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const filter = filters.find((item) => item.param && item.param === params.get("ver"))?.value ?? "all";
  const sort: Sort = params.get("orden") === "nacimiento" ? "birth" : "name";

  const [query, setQuery] = useState(urlQuery);
  const [seenUrl, setSeenUrl] = useState(urlQuery);
  const [writtenUrl, setWrittenUrl] = useState(urlQuery);
  if (urlQuery !== seenUrl) { // The address changed: by our own typing, or by following a link here.
    setSeenUrl(urlQuery);
    if (urlQuery !== writtenUrl) { setQuery(urlQuery); setWrittenUrl(urlQuery); }
  }
  const writeQuery = () => { setWrittenUrl(query); setParam("q", query); };
  useEffect(() => {
    if (query === writtenUrl) return;
    const timer = setTimeout(() => { setWrittenUrl(query); setParam("q", query); }, 300);
    return () => clearTimeout(timer);
  }, [query, writtenUrl]);

  const [adding, setAdding] = useState<string | null>(null); // The name to start with.
  const [linking, setLinking] = useState(false);

  const search = useDeferredValue(query);
  const sorted = useMemo(() => people.map((person) => ({ person, name: searchableName(person) })).sort((a, b) =>
    (sort === "birth" ? (a.person.birthYear ?? Infinity) - (b.person.birthYear ?? Infinity) || 0 : 0) || byName.compare(a.person.displayName, b.person.displayName)), [people, sort]);
  const visible = useMemo(() => {
    const words = foldText(search).split(/\s+/).filter(Boolean);
    const { includes } = filters.find((item) => item.value === filter)!;
    return sorted.filter(({ person, name }) => includes(person) && words.every((word) => name.includes(word))).map(({ person }) => person);
  }, [sorted, search, filter]);

  const gallery = people.length <= GALLERY;
  const listKey = [treeId, search, filter, sort].join("|");
  const [opened, setOpened] = useState(remembered);
  const count = opened.key === listKey ? opened.count : PAGE;
  const open = (next: number) => setOpened({ key: listKey, count: next });
  useEffect(() => { remembered = opened; }, [opened]);

  const groups = useMemo(() => {
    const result: { label: string; short: string; start: number; people: PickablePerson[] }[] = [];
    visible.forEach((person, index) => {
      const group = groupOf(person, sort);
      const last = result.at(-1);
      if (last?.label === group.label) last.people.push(person);
      else result.push({ ...group, start: index, people: [person] });
    });
    return result;
  }, [visible, sort]);
  const grouped = !gallery && visible.length > PAGE / 2;

  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setOpened({ key: listKey, count: count + PAGE }); }, { rootMargin: "1200px" });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [listKey, count]);

  function jump(index: number) {
    const target = groups[index];
    if (target.start + PAGE > count) open(target.start + PAGE);
    // After the rows it needs have been drawn.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const heading = document.getElementById(`grupo-${index}`);
      heading?.scrollIntoView({ block: "start" });
      heading?.focus({ preventScroll: true });
    }));
  }

  const clear = () => { setQuery(""); setWrittenUrl(""); setParam("q", ""); setParam("ver", ""); };
  const actions = canEdit && people.length > 0 && <div className="flex flex-wrap gap-2">
    <Button type="button" onClick={() => setAdding("")}><UserPlus aria-hidden="true" />Agregar persona</Button>
    {people.length > 1 && <Button type="button" variant="outline" onClick={() => setLinking(true)}><Link2 aria-hidden="true" /><span>Vincular<span className="max-sm:sr-only"> a dos personas</span></span></Button>}
  </div>;

  return <>
    <PageHeader title="Personas" description={people.length ? `${people.length.toLocaleString("es")} ${people.length === 1 ? "persona" : "personas"} en este árbol` : undefined} action={actions} />

    {people.length === 0 ? <EmptyState icon={<UsersRound />} title="Todavía no hay nadie aquí"
      action={canEdit && <Button type="button" size="lg" onClick={() => setAdding("")}><UserPlus aria-hidden="true" />Agregar persona</Button>}>
      {canEdit ? "Empieza por ti o por la persona de más edad que recuerdes. Basta con un nombre." : "Cuando se agreguen personas a este árbol, las encontrarás aquí."}
    </EmptyState> : <>
      {(people.length > 6 || query || filter !== "all") && <>
        <div role="search" className={cn("z-20 mt-6 bg-background py-3 sm:mt-8", !gallery && "sticky top-(--bar)")}>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-md">
              <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
              <Input type="search" aria-label="Buscar personas" placeholder="Buscar por nombre" autoComplete="off" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} onBlur={writeQuery} />
            </div>
            <div className="w-36 shrink-0 sm:ml-auto sm:w-56">
              <NativeSelect aria-label="Ordenar por" value={sort} onChange={(event) => setParam("orden", event.target.value === "birth" ? "nacimiento" : "")}>
                <option value="name">Por nombre</option><option value="birth">Por año de nacimiento</option>
              </NativeSelect>
            </div>
          </div>
        </div>
        <Choices legend="Mostrar" hideLegend value={filter} onChange={(next) => setParam("ver", filters.find((item) => item.value === next)!.param)}
          options={filters.map(({ value, label, includes }) => ({ value, label, count: people.filter(includes).length })).filter((item) => item.count > 0 || item.value === filter)} />
        <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "resultado" : "resultados"}</p>
      </>}

      {visible.length === 0 ? <EmptyState title={search.trim() ? <span className="[overflow-wrap:anywhere]">Nadie coincide con «{search.trim()}»</span> : "Nadie en este grupo"}
        action={<div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" onClick={clear}>Ver a todas las personas</Button>
          {canEdit && search.trim() && <Button type="button" onClick={() => setAdding(search.trim().slice(0, 120))}><UserPlus aria-hidden="true" />Agregar a esta persona</Button>}
        </div>}>
        {search.trim() ? "Prueba con una parte del nombre o del apellido." : "Cambia el filtro para ver al resto de la familia."}
      </EmptyState>
        : gallery ? <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 sm:mt-10 sm:grid-cols-3 sm:gap-y-12 lg:grid-cols-4">
          {visible.map((person) => <Portrait key={person.id} treeId={treeId} person={person} />)}
        </ul>
          : <div className={cn("mt-6", grouped && "lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-8")}>
            <div className="min-w-0 space-y-8">
              {grouped ? groups.map((group, index) => group.start < count && <section key={`${group.label}-${index}`} aria-labelledby={`grupo-${index}`}>
                <h2 id={`grupo-${index}`} tabIndex={-1} className="scroll-mt-[calc(var(--bar)+5rem)] border-b pb-2 font-heading text-xl font-medium text-copper outline-none">{group.label}</h2>
                <Rows treeId={treeId} people={group.people.slice(0, count - group.start)} />
              </section>) : <Rows treeId={treeId} people={visible.slice(0, count)} />}
              {visible.length > count && <div ref={more} className="flex justify-center"><Button type="button" variant="outline" onClick={() => open(count + PAGE)}>Mostrar más personas</Button></div>}
            </div>
            {grouped && groups.length > 1 && <nav aria-label={sort === "name" ? "Ir a una letra" : "Ir a una década"} className="max-lg:hidden">
              <ul className="sticky top-[calc(var(--bar)+5rem)] flex max-h-[calc(100dvh-var(--bar)-6rem)] flex-col overflow-y-auto">
                {groups.map((group, index) => <li key={`${group.label}-${index}`}><button type="button" onClick={() => jump(index)} className="block min-h-6 w-full rounded-md px-2 text-center text-xs font-medium text-muted-foreground tabular-nums transition-colors hover:bg-muted hover:text-foreground">{group.short}</button></li>)}
              </ul>
            </nav>}
          </div>}
    </>}

    {adding !== null && <AddPersonDialog treeId={treeId} people={people} couples={couples} initialName={adding} onClose={() => setAdding(null)} />}
    {linking && <LinkPeopleDialog treeId={treeId} people={people} onClose={() => setLinking(false)} />}
  </>;
}

function TreeLink({ treeId, person, className }: { treeId: string; person: PickablePerson; className?: string }) {
  return <Link href={`/dashboard/trees/${treeId}?person=${person.id}`} prefetch={false} title="Ver en el árbol" aria-label={`Ver a ${person.displayName} en el árbol`}
    className={cn("relative z-10 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary", className)}><Network aria-hidden="true" className="size-4" /></Link>;
}

function Portrait({ treeId, person }: { treeId: string; person: PickablePerson }) {
  return <li className="group relative flex min-w-0 flex-col items-start">
    <div className="relative">
      <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} sizes="176px" className="size-32 transition-transform duration-300 group-hover:scale-[1.02] sm:size-44" />
      <TreeLink treeId={treeId} person={person} className="absolute right-0 bottom-0 border bg-surface hover:bg-tint" />
    </div>
    <Link href={`/dashboard/trees/${treeId}/people/${person.id}`} prefetch={false} title={person.displayName}
      className="mt-3 line-clamp-3 max-w-full rounded-md font-heading text-xl leading-tight font-medium tracking-tight [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] group-hover:text-primary sm:text-[1.375rem]">{person.displayName}</Link>
    <p className="mt-1 text-sm text-pretty text-muted-foreground">{personSummary(person)}</p>
  </li>;
}

function Rows({ treeId, people }: { treeId: string; people: PickablePerson[] }) {
  return <ul className="mt-2 grid gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
    {people.map((person) => <li key={person.id} className="group relative -mx-2 flex min-w-0 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted">
      <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} className="size-12" />
      <div className="min-w-0 flex-1">
        <Link href={`/dashboard/trees/${treeId}/people/${person.id}`} prefetch={false} title={person.displayName}
          className="block truncate rounded-sm font-heading text-lg leading-snug font-medium after:absolute after:inset-0 after:rounded-xl after:content-['']">{person.displayName}</Link>
        <p className="truncate text-sm text-muted-foreground">{personSummary(person)}</p>
      </div>
      <TreeLink treeId={treeId} person={person} className="hover:bg-tint" />
    </li>)}
  </ul>;
}
