"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, Maximize, Search, X } from "lucide-react";
import {
  Background, BaseEdge, Controls, Handle, Position, ReactFlow, ReactFlowProvider,
  getViewportForBounds, useReactFlow, type Edge, type EdgeProps, type NodeProps,
} from "@xyflow/react";
import { Button } from "@/components/ui/button";
import { PersonPortrait } from "@/components/person-portrait";
import { TreeRelativeEditor, type RelativeKind } from "@/components/tree-relative-editor";
import { layoutFamilyGraph, viewportKeepingNode, type FamilyGraphData, type FamilyNode } from "@/lib/family-graph";
import { getTreeBranchAction, getTreeGraphAction, searchTreePeopleAction } from "@/lib/tree-exploration-actions";
import { MAX_GENERATIONS, profilePath, type BranchMode } from "@/lib/tree-exploration-options";

const PersonCard = memo(function PersonCard({ data }: NodeProps<FamilyNode>) {
  return (
    <div className={`atlas-node flex h-[72px] w-40 cursor-pointer items-center gap-2 rounded-xl border bg-white px-2 shadow-sm transition-colors hover:border-[#6f9b73] focus-within:border-[#6f9b73] ${data.highlighted ? "atlas-active" : data.connected ? "border-[#719977] ring-2 ring-[#c6dfc3]" : "border-[#cbdcc9]"}`}>
      <Handle id="parent" type="target" position={Position.Top} className="!border-[#719977] !bg-[#719977]" />
      <Handle id="partner-left" type="target" position={Position.Left} className="!border-[#ad7b77] !bg-[#ad7b77]" />
      {data.treeId && <PersonPortrait treeId={data.treeId} mediaId={data.profileMediaId} name={data.name} className="size-12 rounded-xl" sizes="48px" />}
      <div className="min-w-0 flex-1 text-left">
        <p className="line-clamp-2 break-words text-[13px] font-semibold leading-tight text-[#284c34]" title={data.name}>{data.name}</p>
        <p className="mt-0.5 truncate text-xs text-[#53695c]">
          {data.whereaboutsStatus === "missing" ? "Paradero desconocido" : data.lifeStatus === "deceased" ? "Fallecido/a" : data.lifeStatus === "living" ? "Vive" : "Estado desconocido"}
        </p>
      </div>
      <Handle id="partner-right" type="source" position={Position.Right} className="!border-[#ad7b77] !bg-[#ad7b77]" />
      <Handle id="child" type="source" position={Position.Bottom} className="!border-[#719977] !bg-[#719977]" />
    </div>
  );
}, (before, after) => before.data.name === after.data.name && before.data.profileMediaId === after.data.profileMediaId && before.data.lifeStatus === after.data.lifeStatus && before.data.whereaboutsStatus === after.data.whereaboutsStatus && before.data.highlighted === after.data.highlighted && before.data.connected === after.data.connected && before.data.treeId === after.data.treeId);

const nodeTypes = { person: PersonCard };

function PartnerArc({ sourceX, sourceY, targetX, targetY, style, data }: EdgeProps) {
  // Non-adjacent partners route above the entire row, clear of intermediate cards.
  const top = sourceY - 72 - Math.max(0, Number(data?.hops ?? 2) - 2) * 16;
  return <BaseEdge path={`M ${sourceX} ${sourceY} L ${sourceX + 18} ${sourceY} L ${sourceX + 18} ${top} L ${targetX - 18} ${top} L ${targetX - 18} ${targetY} L ${targetX} ${targetY}`} style={style} />;
}

const edgeTypes = { partnerArc: PartnerArc };

type SearchResult = Awaited<ReturnType<typeof searchTreePeopleAction>>[number];
type Branch = NonNullable<Awaited<ReturnType<typeof getTreeBranchAction>>>;

function Canvas({ treeId, data, canEdit, guided, initialPersonId, initialMode, initialGenerations }: {
  treeId: string; data: FamilyGraphData; canEdit: boolean; guided: boolean; initialPersonId?: string; initialMode?: BranchMode; initialGenerations?: number;
}) {
  const router = useRouter();
  const { getViewport, setViewport, setCenter } = useReactFlow<FamilyNode, Edge>();
  const historyRef = useRef<HTMLAnchorElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const previousGraph = useRef<Awaited<ReturnType<typeof layoutFamilyGraph>> | null>(null);
  const initialFocusDone = useRef(false);
  const viewportStorageKey = `arbora:tree-viewport:${treeId}`;
  const [flowReady, setFlowReady] = useState(false);
  const [touchDevice, setTouchDevice] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [currentData, setCurrentData] = useState(data);
  const [graph, setGraph] = useState<Awaited<ReturnType<typeof layoutFamilyGraph>> | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialPersonId && data.people.some((p) => p.id === initialPersonId) ? initialPersonId : null);
  const selectedRef = useRef(selectedId);
  const [mode, setMode] = useState<BranchMode | null>(initialMode ?? null);
  const [generations, setGenerations] = useState(initialGenerations ?? 4);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [branchLoading, setBranchLoading] = useState(!!initialMode && !!initialPersonId);
  const [branchError, setBranchError] = useState(false);
  const [branchRequest, setBranchRequest] = useState(0);
  const [editing, setEditing] = useState<RelativeKind | null>(null);
  const [notice, setNotice] = useState("");
  const [guide, setGuide] = useState(guided);

  function toggleGuide(next: boolean) {
    setGuide(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("guide", "1");
    else url.searchParams.delete("guide");
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);
  useEffect(() => {
    const media = window.matchMedia("(pointer: coarse)");
    const update = () => setTouchDevice(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setCurrentData(data));
    return () => cancelAnimationFrame(frame);
  }, [data]);

  useEffect(() => {
    let active = true;
    let frame = 0;
    // React retains this component after a refresh; discard stale nodes if the
    // new layout fails rather than leaving the previous tree visible.
    layoutFamilyGraph(currentData, previousGraph.current).then((result) => {
      if (active) {
        const previous = previousGraph.current;
        const previousAnchor = previous?.nodes.find((node) => node.id === selectedRef.current);
        const nextAnchor = result.nodes.find((node) => node.id === selectedRef.current);
        const viewport = previousAnchor && nextAnchor ? getViewport() : null;
        previousGraph.current = result;
        setGraph(result); setError(false);
        if (viewport && previousAnchor && nextAnchor && (previousAnchor.position.x !== nextAnchor.position.x || previousAnchor.position.y !== nextAnchor.position.y)) frame = requestAnimationFrame(() => {
          void setViewport(viewportKeepingNode(viewport, previousAnchor.position, nextAnchor.position));
        });
      }
    }).catch(() => {
      if (active) { setGraph(null); setError(true); }
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [currentData, getViewport, setViewport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let previous: { width: number; height: number } | null = null;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (previous && initialFocusDone.current && width && height) {
        const viewport = getViewport();
        void setViewport({ ...viewport, x: viewport.x + (width - previous.width) / 2, y: viewport.y + (height - previous.height) / 2 });
      }
      previous = { width, height };
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [getViewport, setViewport]);

  useEffect(() => {
    if (!query.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      searchTreePeopleAction(treeId, query).then((matches) => {
        if (active) { setResults(matches); setSearching(false); setSearchError(false); }
      }).catch(() => {
        if (active) { setResults([]); setSearching(false); setSearchError(true); }
      });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [treeId, query]);

  useEffect(() => {
    if (!selectedId || !mode) return;
    let active = true;
    getTreeBranchAction(treeId, selectedId, mode, generations).then((result) => {
      if (active) { setBranch(result); setBranchLoading(false); setBranchError(!result); }
    }).catch(() => {
      if (active) { setBranch(null); setBranchLoading(false); setBranchError(true); }
    });
    return () => { active = false; };
  }, [treeId, selectedId, mode, generations, branchRequest]);

  const centerAndFit = useCallback((duration = 350) => {
    const canvas = canvasRef.current;
    if (!graph?.nodes.length || !canvas?.clientWidth || !canvas.clientHeight) return;
    // Layout has known card dimensions, so calculate the viewport directly.
    // fitView() during the first render can run before React Flow measures its nodes.
    const minX = Math.min(...graph.nodes.map((node) => node.position.x));
    const minY = Math.min(...graph.nodes.map((node) => node.position.y));
    const maxX = Math.max(...graph.nodes.map((node) => node.position.x + 160));
    const maxY = Math.max(...graph.nodes.map((node) => node.position.y + 72));
    const viewport = getViewportForBounds(
      { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
      canvas.clientWidth, canvas.clientHeight, 0.15, 2, 0.18,
    );
    void setViewport(viewport, { duration });
  }, [graph, setViewport]);

  useEffect(() => {
    if (!graph || !flowReady || initialFocusDone.current) return;
    const frame = requestAnimationFrame(() => {
      initialFocusDone.current = true;
      try {
        const saved = JSON.parse(sessionStorage.getItem(viewportStorageKey) ?? "null");
        if (saved?.personId === selectedId && Number.isFinite(saved.x) && Number.isFinite(saved.y) && Number.isFinite(saved.zoom) && saved.zoom >= 0.15 && saved.zoom <= 2) {
          void setViewport({ x: saved.x, y: saved.y, zoom: saved.zoom });
          return;
        }
      } catch { /* Ignore a stale or unavailable session store. */ }
      const node = graph.nodes.find((person) => person.id === selectedId);
      if (node) void setCenter(node.position.x + 80, node.position.y + 36, { zoom: 1, duration: 350 });
      else centerAndFit(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [graph, flowReady, selectedId, setCenter, setViewport, centerAndFit, viewportStorageKey]);

  const saveViewport = useCallback(() => {
    try { sessionStorage.setItem(viewportStorageKey, JSON.stringify({ ...getViewport(), personId: selectedRef.current })); }
    catch { /* Browsers may disable session storage. */ }
  }, [getViewport, viewportStorageKey]);
  // Save while React Flow is still mounted. Its viewport resets during teardown.
  useEffect(() => {
    if (initialFocusDone.current) saveViewport();
    window.addEventListener("pagehide", saveViewport);
    return () => window.removeEventListener("pagehide", saveViewport);
  }, [saveViewport, selectedId]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedId) url.searchParams.set("person", selectedId);
    else url.searchParams.delete("person");
    if (mode && selectedId) url.searchParams.set("mode", mode);
    else url.searchParams.delete("mode");
    url.searchParams.set("generations", String(generations));
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [selectedId, mode, generations]);

  const selectPerson = (id: string, focus = false) => {
    selectedRef.current = id;
    setSelectedId(id);
    setEditing(null);
    setNotice("");
    setMode(null);
    setBranch(null);
    setBranchError(false);
    setQuery("");
    setResults([]);
    setSearching(false);
    if (window.matchMedia("(max-width: 63.99rem)").matches) {
      requestAnimationFrame(() => historyRef.current?.scrollIntoView({ block: "nearest" }));
    }
    if (focus) {
      requestAnimationFrame(() => historyRef.current?.focus());
      const node = graph?.nodes.find((item) => item.id === id);
      if (node) void setCenter(node.position.x + 80, node.position.y + 36, { zoom: Math.max(getViewport().zoom, 0.75), duration: 350 });
    }
  };
  const chooseMode = (next: BranchMode) => {
    setBranch(null);
    setBranchLoading(true);
    setBranchError(false);
    setMode(next);
    setBranchRequest((current) => current + 1);
  };
  const { shownNodes, shownEdges } = useMemo(() => {
    const visible = mode && branch ? new Set(branch.personIds) : null;
    const branchEdges = mode && branch ? new Set(branch.edges.map((link) => `parent:${link.parentId}:${link.childId}`)) : null;
    const connected = new Set<string>();
    if (selectedId) for (const edge of graph?.edges ?? []) {
      if (edge.source === selectedId) connected.add(edge.target);
      if (edge.target === selectedId) connected.add(edge.source);
    }
    return {
      shownNodes: graph?.nodes.map((node) => ({
        ...node,
        data: { ...node.data, treeId, highlighted: node.id === selectedId, connected: connected.has(node.id) },
        style: { ...node.style, opacity: visible && !visible.has(node.id) ? 0.22 : 1 },
      })) ?? [],
      shownEdges: graph?.edges.map((edge) => {
        const inBranch = !visible || (edge.id.startsWith("partner:") ? visible.has(edge.source) && visible.has(edge.target) : branchEdges?.has(edge.id));
        const direct = selectedId && (edge.source === selectedId || edge.target === selectedId);
        // Multiple parent edges can share one trunk. Keep text out of the
        // crossing and identify non-biological links in the person sheet.
        return {
          ...edge, label: undefined,
          ariaLabel: typeof edge.label === "string" ? edge.label : edge.ariaLabel,
          style: { ...edge.style, opacity: inBranch ? 1 : 0.15, strokeWidth: direct ? 3.5 : 2 },
          zIndex: direct ? 3 : edge.zIndex,
        };
      }) ?? [],
    };
  }, [graph, treeId, selectedId, mode, branch]);
  const selected = currentData.people.find((person) => person.id === selectedId);

  const specialLinks = useMemo(() => {
    if (!selectedId) return [];
    const names = new Map(currentData.people.map((person) => [person.id, person.displayName]));
    return currentData.parents.flatMap(({ parentId, childId, relationType }) => {
      if (!relationType || relationType === "biological" || (parentId !== selectedId && childId !== selectedId)) return [];
      const other = parentId === selectedId ? childId : parentId;
      return [{ id: parentId + ":" + childId, name: names.get(other), type: relationType === "adoptive" ? "Adopción" : "Otro vínculo" }];
    });
  }, [currentData, selectedId]);

  async function onRelativeSaved(id: string) {
    // The write has already committed. Never present a read failure as a failed save.
    setEditing(null);
    setNotice("Vínculo guardado. Actualizando el árbol…");
    const updated = await getTreeGraphAction(treeId).catch(() => null);
    if (!updated) {
      setNotice("Vínculo guardado. No pudimos recargar el árbol. Actualiza la página antes de agregar otra persona.");
      router.refresh();
      return;
    }
    setCurrentData(updated);
    setNotice(`Vínculo guardado con ${updated.people.find((member) => member.id === id)?.displayName ?? "la persona seleccionada"}.`);
    setBranchRequest((value) => value + 1);
    router.refresh();
  }

  const profileHref = selected
    ? profilePath(treeId, selected.id, { focus: selected.id, mode, generations, guide })
    : null;

  return (
    <section aria-label="Árbol genealógico interactivo" className="atlas-workspace">
      <h2 className="sr-only">Árbol interactivo</h2>
      <div className="atlas-map">
        <div className="atlas-tools">
          <label className="relative min-w-0 flex-1" htmlFor="tree-search">
            <span className="sr-only">Buscar familiares en este árbol</span>
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#527266]" />
            <input id="tree-search" type="search" autoComplete="off" value={query} placeholder="Buscar familiar"
              className="h-10 w-full rounded-xl border bg-white pr-2 pl-9 text-base sm:text-sm"
              onChange={(event) => {
                setQuery(event.target.value); setResults([]); setSearchError(false); setSearching(!!event.target.value.trim());
              }} />
          </label>
          <Button type="button" variant="outline" aria-label="Centrar y ajustar" title="Centrar y ajustar" onClick={() => centerAndFit()} disabled={!graph || !flowReady}>
            <Maximize /><span className="hidden sm:inline">Centrar y ajustar</span>
          </Button>
        </div>
        {query.trim() && <div className="space-y-2 px-4 pb-3">
        <div role="status" aria-live="polite" className="text-sm text-[#607266]">
          {searching ? "Buscando…" : searchError ? "No se pudo buscar. Inténtalo de nuevo." : results.length === 0 ? "No se encontraron familiares." : `${results.length} ${results.length === 1 ? "resultado" : "resultados"}`}
        </div>
        {results.length > 0 && <ul className="max-h-48 overflow-y-auto rounded-lg border border-[#e1e9de]" aria-label="Resultados de búsqueda">
           {results.map((person) => <li key={person.id}><button type="button" className="w-full min-h-11 px-3 py-2 text-left text-sm hover:bg-[#edf4e9] focus:bg-[#edf4e9]" onClick={() => selectPerson(person.id, true)}>
            <span className="font-medium">{person.displayName}</span><span className="ml-2 text-xs text-[#4d6559]">{person.givenName && person.familyName ? `${person.givenName} ${person.familyName} · ` : ""}ID {person.id.slice(0, 8)}</span>
          </button></li>)}
        </ul>}
        </div>}
      {error && <p role="alert" className="p-4 text-sm text-red-700">No se pudo organizar el árbol. Actualiza la página para intentarlo de nuevo.</p>}
      {!graph && !error && <p role="status" className="p-4 text-sm text-[#607266]">Organizando el árbol…</p>}
       {touchDevice && <div className="flex items-center justify-between gap-3 border-b border-[#e8eee6] px-4 py-2 text-xs text-[#607266]">
         <span>{exploring ? "Arrastra para recorrer · pellizca para ampliar" : "Desliza para continuar por la página"}</span>
         <Button type="button" size="sm" variant="outline" aria-pressed={exploring} onClick={() => setExploring((value) => !value)}>{exploring ? "Salir del árbol" : "Explorar árbol"}</Button>
       </div>}
       <div ref={canvasRef} className={`family-tree-canvas relative atlas-viewport w-full ${touchDevice && !exploring ? "family-tree-scroll" : ""}`}>
         <ReactFlow<FamilyNode, Edge>
           onInit={() => setFlowReady(true)}
           onMoveEnd={saveViewport}
          nodes={shownNodes}
          edges={shownEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
           onNodeClick={(_, node) => selectPerson(node.id)}
          onKeyDown={(event) => {
            const id = (event.target as HTMLElement).closest<HTMLElement>(".react-flow__node[data-id]")?.dataset.id;
            if (!id) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
               selectPerson(id);
               requestAnimationFrame(() => historyRef.current?.focus());
            }
          }}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesFocusable={false}
           panOnDrag={!touchDevice || exploring}
           zoomOnScroll={!touchDevice}
           zoomOnPinch={!touchDevice || exploring}
          minZoom={0.15}
          maxZoom={2}
        >
          <Background color="#bacfc1" gap={22} size={1} />
           <Controls showInteractive={false} showFitView={false} position="bottom-left" />
         </ReactFlow>
         <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-2 sm:bottom-4 sm:right-4">
           {selected && <Button type="button" size="sm" variant="outline" className="bg-white shadow-sm" onClick={() => {
             const node = graph?.nodes.find((item) => item.id === selected.id);
             if (node) void setCenter(node.position.x + 80, node.position.y + 36, { zoom: getViewport().zoom, duration: 350 });
           }}>Centrar persona</Button>}
           <Button type="button" size="sm" variant="outline" className="bg-white shadow-sm" onClick={() => { setMode(null); setBranch(null); setBranchError(false); centerAndFit(); }}>Vista completa</Button>
         </div>
        {selected && editing && canEdit && <TreeRelativeEditor key={`${selected.id}:${editing}`} treeId={treeId} anchor={selected} relationship={editing} people={currentData.people} onClose={() => setEditing(null)} onSaved={onRelativeSaved} />}
      </div>
      </div>
      <aside aria-label="Ficha del árbol" className="atlas-facts">
        {selected && profileHref ? (
          <div className="atlas-selected">
            <PersonPortrait treeId={treeId} mediaId={selected.profileMediaId} name={selected.displayName} className="atlas-avatar" sizes="84px" />
            <div className="min-w-0">
              <h3 className="font-heading text-2xl leading-tight tracking-tight">{selected.displayName}</h3>
              <p className="mt-1 text-sm text-[#d3e8df]">
                {selected.lifeStatus === "living" ? "Vive" : selected.lifeStatus === "deceased" ? "Fallecido/a" : "Estado vital desconocido"}
                {selected.whereaboutsStatus === "missing" && " · Paradero desconocido"}
              </p>
            </div>
            <button type="button" aria-label="Quitar selección" className="grid size-11 place-items-center rounded-full hover:bg-white/15"
              onClick={() => { setSelectedId(null); setMode(null); setBranch(null); }}>
              <X className="size-5" />
            </button>
            <Link ref={historyRef} className="atlas-read" href={profileHref} onClick={saveViewport}>
              <BookOpen className="size-4" /> Leer su historia
            </Link>
          </div>
        ) : <div className="atlas-empty">
          <h3 className="font-heading text-2xl">Explora tu familia</h3>
          <p className="mt-1 text-sm text-[#dbece2]">Selecciona a alguien en el árbol para leer su historia y descubrir sus vínculos.</p>
        </div>}
        {(canEdit || selected || notice) && <div className="space-y-4 p-4">
        {canEdit && guide && <div className="text-sm leading-6 text-[#345c4b]">
          <p className="font-semibold">Paso 3 · Construye las primeras generaciones</p>
            <p>{selected ? "Agrega un familiar con su nombre o vincula a alguien del árbol." : "Selecciona una persona para agregar progenitores, hijos o parejas."}</p>
          <button type="button" className="text-link min-h-10" onClick={() => toggleGuide(false)}>Omitir guía</button>
        </div>}
        {selected && <div className="flex flex-wrap items-center gap-2 text-sm">
          <p className="basis-full text-sm font-semibold">Explorar rama</p>
          <Button type="button" size="sm" aria-pressed={mode === "ancestors"} variant={mode === "ancestors" ? "default" : "outline"} onClick={() => chooseMode("ancestors")}>Ver ascendientes</Button>
          <Button type="button" size="sm" aria-pressed={mode === "descendants"} variant={mode === "descendants" ? "default" : "outline"} onClick={() => chooseMode("descendants")}>Ver descendientes</Button>
          <label htmlFor="generations">Generaciones</label>
          <select id="generations" className="rounded-lg border border-[#cbdcc9] px-2 py-1" value={generations} onChange={(event) => {
            setBranch(null); setBranchLoading(!!mode); setGenerations(Number(event.target.value));
          }}>{Array.from({ length: MAX_GENERATIONS }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
        </div>}
        {selected && canEdit && <div className="flex flex-wrap gap-2" aria-label={`Acciones para ${selected.displayName}`}>
          <p className="basis-full border-t pt-3 text-sm font-semibold">Agregar familiar</p>
          {(["parent", "child", "partner"] as const).map((kind) => <Button key={kind} type="button" size="sm" variant="outline" onClick={() => { setEditing(kind); setNotice(""); }}>{ { parent: "Agregar padre/madre", child: "Agregar hijo/a", partner: "Agregar pareja" }[kind]}</Button>)}
        </div>}
        {specialLinks.length > 0 && <ul className="space-y-1 border-t pt-3 text-sm">
          {specialLinks.map((item) => <li key={item.id}><strong>{item.type}</strong> · {item.name}</li>)}
        </ul>}
        {notice && <p role="status" className="form-success text-sm">{notice}</p>}
        {mode && selected && <p role="status" className="text-sm text-[#607266]">{branchLoading ? "Explorando rama…" : branchError ? "No se pudo explorar la rama." : branch?.personIds.length === 1 ? `No hay ${mode === "ancestors" ? "ascendientes" : "descendientes"} registrados.` : `Mostrando ${mode === "ancestors" ? "ascendientes" : "descendientes"} de ${selected.displayName}.`}</p>}
        {canEdit && !guide && <button type="button" className="text-link text-sm" onClick={() => toggleGuide(true)}>Retomar guía</button>}
        </div>}
      </aside>
      <div className="flex flex-wrap gap-x-5 gap-y-2 px-1 text-xs text-[#465e52] lg:col-span-full">
        <span><span className="mr-2 inline-block w-7 border-t-2 border-[#719977] align-middle" />Progenitor–hijo/a</span>
        <span><span className="mr-2 inline-block w-7 border-t-2 border-dashed border-[#6b78a2] align-middle" />Adopción</span>
        <span><span className="mr-2 inline-block w-7 border-t-2 border-dotted border-[#9a8450] align-middle" />Otro vínculo</span>
        <span><svg className="mr-2 inline-block align-middle" aria-hidden="true" width="32" height="4"><path d="M0 2H32" stroke="#ad7b77" strokeWidth="2" strokeDasharray="10 3 2 3" /></svg>Pareja</span>
      </div>
    </section>
  );
}

export function FamilyTreeCanvas(props: { treeId: string; data: FamilyGraphData; canEdit: boolean; guided: boolean; initialPersonId?: string; initialMode?: BranchMode; initialGenerations?: number }) {
  return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>;
}

// The directory remains server-rendered, but its links must follow the live
// history.replaceState selection, not the server's original search parameters.
export function PersonDirectoryLink({ treeId, personId, name }: { treeId: string; personId: string; name: string }) {
  const params = useSearchParams();
  const href = profilePath(treeId, personId, {
    focus: params.get("person"), mode: params.get("mode"),
    generations: Number(params.get("generations")), guide: params.get("guide") === "1",
  });
  return <Link href={href} className="text-link block truncate text-sm font-semibold">{name}</Link>;
}
