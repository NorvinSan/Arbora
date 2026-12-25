"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Background, ReactFlow, ReactFlowProvider, useReactFlow, type AriaLabelConfig, type Viewport } from "@xyflow/react";
import { TreeAddButtons } from "@/components/tree-add-buttons";
import { edgeTypes, nodeTypes, TreeView } from "@/components/tree-card";
import { TreeBranchControl, TreeZoomControl } from "@/components/tree-controls";
import { TreeEmptyStart } from "@/components/tree-empty-start";
import { indexFamilies, type RelativeKind } from "@/components/tree-family";
import { TreePersonPanel } from "@/components/tree-person-panel";
import { TreeRelativeEditor, type AddedRelative } from "@/components/tree-relative-editor";
import { TreeSearch } from "@/components/tree-search";
import { cardCentre, freeArea, isInside, MAX_ZOOM, MIN_ZOOM, openingViewport, viewportFitting, viewportOn, type Stage } from "@/components/tree-viewport";
import { dismissToast, toast } from "@/components/ui/toast";
import { offline, type ActionResult } from "@/lib/action-result";
import { layoutFamilyGraph, viewportKeepingNode, type FamilyEdge, type FamilyGraph, type FamilyGraphData, type FamilyNode } from "@/lib/family-graph";
import { prefersStillness } from "@/lib/motion";
import { plural } from "@/lib/plural";
import { deleteParentChildAction, deletePartnershipAction } from "@/lib/relation-actions";
import { deletePersonAction } from "@/lib/tree-actions";
import { getTreeBranchAction, getTreeGraphAction } from "@/lib/tree-exploration-actions";
import { MAX_GENERATIONS, profilePath, type BranchMode } from "@/lib/tree-exploration-options";

type Selection = { personId: string | null; mode: BranchMode | null; generations: number };
type Branch = NonNullable<Awaited<ReturnType<typeof getTreeBranchAction>>>;
type SavedView = Viewport & { personId: string | null; topologyKey: string };

const ariaLabels: Partial<AriaLabelConfig> = {
  "node.a11yDescription.default": "Pulsa Enter para abrir su ficha. Con las flechas pasas a sus familiares: arriba, madre o padre; abajo, hijos; a los lados, pareja o hermanos.",
  "node.a11yDescription.keyboardDisabled": "Pulsa Enter para abrir su ficha.",
  "edge.a11yDescription.default": "Vínculo familiar.",
  "handle.ariaLabel": "Vínculo",
};

const branchNames: Record<BranchMode, string> = { ancestors: "ascendientes", descendants: "descendientes" };
const travel = () => prefersStillness() ? 0 : 400;
const GROWTH = 1100; // Longer than the last card takes to arrive.
const GROWTH_LIMIT = 300; // Beyond this many people, opening quickly matters more.

function readSelection(params: Pick<URLSearchParams, "get">, people: { has: (id: string) => boolean }): Selection {
  const id = params.get("person"), mode = params.get("mode"), count = Number(params.get("generations"));
  const personId = id && people.has(id) ? id : null;
  return {
    personId, mode: personId && (mode === "ancestors" || mode === "descendants") ? mode : null,
    generations: Number.isInteger(count) && count >= 1 && count <= MAX_GENERATIONS ? count : 4,
  };
}

function writeSelection({ personId, mode, generations }: Selection, push: boolean) {
  const url = new URL(window.location.href);
  for (const key of ["person", "mode", "generations", "guide", "imported", "relations", "events"]) url.searchParams.delete(key);
  if (personId) url.searchParams.set("person", personId);
  if (personId && mode) { url.searchParams.set("mode", mode); url.searchParams.set("generations", String(generations)); }
  window.history[push ? "pushState" : "replaceState"](null, "", url.pathname + url.search);
}

const fullHeight = "h-[calc(100dvh-var(--bar)-var(--tabbar))]";

type Props = { treeId: string; data: FamilyGraphData; canEdit: boolean };

export function FamilyTreeCanvas({ treeId, data: serverData, canEdit }: Props) {
  const [data, setData] = useState(serverData);
  const [seenServerData, setSeenServerData] = useState(serverData);
  if (serverData !== seenServerData) { setSeenServerData(serverData); setData(serverData); }
  const [firstPerson, setFirstPerson] = useState<string>();

  const reload = useCallback(async () => {
    const updated = await getTreeGraphAction(treeId).catch(() => null);
    if (updated) setData(updated);
    else toast("Los cambios se guardaron, pero no pudimos actualizar el árbol.", { tone: "error", action: { label: "Recargar", onClick: () => window.location.reload() } });
    return updated;
  }, [treeId]);

  if (!data.people.length) return <div className={`${fullHeight} overflow-y-auto`}>
    <TreeEmptyStart treeId={treeId} canEdit={canEdit} onAdded={(id) => { setFirstPerson(id); void reload(); }} />
  </div>;
  return <ReactFlowProvider><Workspace treeId={treeId} data={data} canEdit={canEdit} reload={reload} firstPerson={firstPerson} /></ReactFlowProvider>;
}

function Workspace({ treeId, data, canEdit, reload, firstPerson }: Props & { reload: () => Promise<Awaited<ReturnType<typeof getTreeGraphAction>>>; firstPerson?: string }) {
  const { getViewport, setViewport, zoomTo } = useReactFlow<FamilyNode, FamilyEdge>();
  const root = useRef<HTMLDivElement>(null), stageRef = useRef<HTMLDivElement>(null), controls = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null);

  const families = useMemo(() => indexFamilies(data), [data]);
  // The address and not the page's props: Back brings back the page as it was first rendered.
  const searchParams = useSearchParams();
  const [choice, setSelection] = useState(() => readSelection(firstPerson ? new URLSearchParams({ person: firstPerson }) : searchParams, families.people));
  // Somebody deleted elsewhere simply stops being selected.
  const selected = choice.personId ? families.people.get(choice.personId) : undefined;
  const selectedId = selected?.id ?? null, mode = selected ? choice.mode : null, { generations } = choice;

  // The canvas is laid out once its size is known, so it opens in the right place instead of jumping there.
  const [opening, setOpening] = useState<{ stage: Stage; saved: SavedView | null } | null>(null);
  const measured = opening !== null, storageKey = `arbora:tree-viewport:${treeId}`;
  const graph = useMemo(() => measured ? layoutFamilyGraph(data) : null, [data, measured]);
  const [firstViewport, setFirstViewport] = useState<Viewport | null>(null);
  const [growing, setGrowing] = useState<{ y: number; zoom: number; height: number } | null>(null);
  const [arrived, setArrived] = useState<string | null>(null);
  if (graph?.nodes.length && opening && !firstViewport) {
    const { saved, stage } = opening;
    const valid = saved && saved.personId === selectedId && saved.topologyKey === graph.topologyKey && [saved.x, saved.y].every(Number.isFinite) && saved.zoom >= MIN_ZOOM && saved.zoom <= MAX_ZOOM;
    const first = valid ? { x: saved.x, y: saved.y, zoom: saved.zoom } : openingViewport(graph, families, stage, selectedId);
    setFirstViewport(first);
    // Somebody coming back to where they were finds it as they left it.
    if (!valid && data.people.length <= GROWTH_LIMIT) setGrowing({ y: first.y, zoom: first.zoom, height: stage.height });
  }

  const [editing, setEditing] = useState<RelativeKind | null>(null);
  const [hint, setHint] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [branch, setBranch] = useState<{ of: string; mode: BranchMode; result: Branch | null } | null>(null);
  const [branchAttempt, setBranchAttempt] = useState(0);

  // Coming back from a profile with a branch open: the saved viewport wins over fitting the branch.
  const returned = useRef(choice.mode !== null);

  // Handlers and effects that outlive a render read the current values from here.
  const live = useRef({ graph, families, selectedId, choice, editing });
  useEffect(() => { live.current = { graph, families, selectedId, choice, editing }; });
  const mayLeaveEditor = useRef<(() => boolean) | null>(null);

  const measure = useCallback((): Stage => {
    const element = stageRef.current;
    if (!element) return { width: 0, height: 0, bar: 0, sheet: 0 }; // Already leaving the page.
    return { width: element.clientWidth, height: element.clientHeight, bar: controls.current?.offsetHeight ?? 0, sheet: root.current?.querySelector("aside")?.offsetHeight ?? 0 };
  }, []);
  const area = useCallback((isSelected = !!live.current.selectedId) => freeArea(measure(), isSelected), [measure]);
  const positionOf = (id: string) => live.current.graph?.nodes.find((node) => node.id === id)?.position;

  useEffect(() => {
    let previous: Stage | null = null;
    const observer = new ResizeObserver(() => {
      const stage = measure();
      if (!stage.width || !stage.height) return;
      if (!previous) {
        let saved: SavedView | null = null;
        try { saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); } catch { /* Storage may be blocked or stale. */ }
        setOpening({ stage, saved });
      } else {
        const viewport = getViewport();
        void setViewport({ ...viewport, x: viewport.x + (stage.width - previous.width) / 2, y: viewport.y + (stage.height - previous.height) / 2 });
      }
      previous = stage;
    });
    observer.observe(stageRef.current!);
    return () => observer.disconnect();
  }, [getViewport, measure, setViewport, storageKey]);

  const saveViewport = useCallback(() => {
    const { graph, selectedId } = live.current;
    if (!graph?.nodes.length) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ ...getViewport(), personId: selectedId, topologyKey: graph.topologyKey } satisfies SavedView)); } catch { /* Not essential. */ }
  }, [getViewport, storageKey]);

  const goTo = useCallback((id: string, duration = travel()) => {
    const position = positionOf(id);
    if (position) void setViewport(viewportOn(cardCentre(position), area(true), Math.max(getViewport().zoom, 0.6)), { duration });
  }, [area, getViewport, setViewport]);
  const fit = useCallback((ids?: Set<string>) => {
    const nodes = live.current.graph?.nodes.filter((node) => !ids || ids.has(node.id)) ?? [];
    if (nodes.length) void setViewport(viewportFitting(nodes.map((node) => node.position), area()), { duration: travel() });
  }, [area, setViewport]);

  /** `history`: a person chosen by hand is a step Back can undo; everything else rewrites the current one. */
  const select = useCallback((next: Selection, { history = "push", focus = false, move = true }: { history?: "push" | "replace" | "none"; focus?: boolean; move?: boolean } = {}) => {
    if (!root.current) return; // A save or an undo may finish after leaving the tree.
    const { choice } = live.current;
    returned.current = false;
    setSelection(next);
    setSheetOpen(false); // What changed is on the canvas, so let it be seen.
    if (history !== "none") writeSelection(next, history === "push" && next.personId !== choice.personId);
    // Wait for the panel, whose size decides where the middle is.
    requestAnimationFrame(() => {
      if (next.personId && move) goTo(next.personId);
      if (focus) heading.current?.focus({ preventScroll: true });
      saveViewport();
    });
  }, [goTo, saveViewport]);
  const choose = useCallback((id: string, focus = false) => select({ personId: id, mode: null, generations: live.current.choice.generations }, { focus }), [select]);

  const focusCard = useCallback((id: string) => {
    // A card outside the screen is not in the page until the canvas has travelled to it.
    let tries = 0;
    const attempt = () => {
      const card = root.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
      if (card) card.focus({ preventScroll: true }); else if (tries++ < 40) requestAnimationFrame(attempt);
    };
    attempt();
  }, []);
  const deselect = useCallback(() => {
    const { selectedId, choice } = live.current;
    if (!selectedId) return;
    const inPanel = root.current?.querySelector("aside")?.contains(document.activeElement);
    select({ ...choice, personId: null, mode: null }, { history: "replace" });
    if (inPanel) focusCard(selectedId);
  }, [focusCard, select]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("[role=dialog], [role=alertdialog], [role=menu]")) deselect();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pagehide", saveViewport);
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("pagehide", saveViewport); };
  }, [deselect, saveViewport]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const count = (key: string) => /^\d{1,6}$/.test(params.get(key) ?? "") ? Number(params.get(key)) : 0;
    if (count("imported")) toast(`Importación completa: ${plural(count("imported"), "persona", "personas")}, ${plural(count("relations"), "vínculo", "vínculos")} y ${plural(count("events"), "momento", "momentos")}.`);
    const { choice } = live.current;
    if (["imported", "relations", "events", "guide"].some((key) => params.has(key)) || choice.personId !== params.get("person")) writeSelection(choice, false);
  }, []);

  // Back, Forward and links to somebody in this same tree change the address first.
  useEffect(() => {
    if (window.location.pathname !== `/dashboard/trees/${treeId}`) return;
    const { choice, editing, families } = live.current;
    const next = readSelection(new URLSearchParams(window.location.search), families.people);
    if (next.personId === choice.personId && next.mode === choice.mode && (!next.mode || next.generations === choice.generations)) return;
    if (editing) {
      if (!mayLeaveEditor.current?.()) return writeSelection(choice, true);
      setEditing(null);
    }
    select(next, { history: "none" });
  }, [searchParams, select, treeId]);

  // Its "Deshacer" belongs to this screen: elsewhere it could delete the person being edited.
  useEffect(() => () => dismissToast("tree-added"), []);

  useEffect(() => { if (firstPerson) heading.current?.focus({ preventScroll: true }); }, [firstPerson]);

  useEffect(() => {
    if (!growing && !arrived) return;
    // Cards leave the page when they are off screen: without this they would grow again on the way back.
    const timer = setTimeout(() => { setGrowing(null); setArrived(null); }, GROWTH);
    return () => clearTimeout(timer);
  }, [growing, arrived]);

  // When links change the tree is rearranged around the selected card, which stays where it was.
  const drawn = useRef<FamilyGraph | null>(null);
  useEffect(() => {
    const old = drawn.current;
    const before = old?.nodes.find((node) => node.id === live.current.selectedId)?.position;
    drawn.current = graph;
    const after = before && positionOf(live.current.selectedId!);
    if (before && after && (before.x !== after.x || before.y !== after.y)) void setViewport(viewportKeepingNode(getViewport(), before, after));
    if (!old || !graph || old.topologyKey === graph.topologyKey || prefersStillness()) return;
    // Everybody else walks from their old place to the new one, and the lines come back once they arrive.
    const shift = before && after ? { x: after.x - before.x, y: after.y - before.y } : { x: 0, y: 0 };
    const places = new Map(old.nodes.map((node) => [node.id, node.position]));
    for (const card of root.current?.querySelectorAll<HTMLElement>(".react-flow__node[data-id] [data-card]") ?? []) {
      const id = card.closest<HTMLElement>("[data-id]")!.dataset.id!, from = places.get(id), to = positionOf(id);
      if (!from || !to) continue;
      const x = from.x - to.x + shift.x, y = from.y - to.y + shift.y;
      if (x || y) card.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { duration: 500, easing: "cubic-bezier(0.3, 0, 0.1, 1)" });
    }
    root.current?.querySelector(".react-flow__edges")?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 700 });
  }, [graph, getViewport, setViewport]);

  useEffect(() => {
    if (!selectedId || !mode) return;
    let active = true;
    getTreeBranchAction(treeId, selectedId, mode, generations).catch(() => null).then((result) => {
      if (!active) return;
      setBranch({ of: selectedId, mode, result });
      const keep = returned.current && opening?.saved?.personId === selectedId;
      returned.current = false;
      if (result && result.personIds.length > 1 && !keep) fit(new Set(result.personIds));
    });
    return () => { active = false; };
  }, [treeId, selectedId, mode, generations, branchAttempt, data, fit, opening]);
  const currentBranch = branch && branch.of === selectedId && branch.mode === mode ? branch : null;

  const view = useMemo(() => {
    const family = selectedId ? families.of(selectedId) : null;
    const result = currentBranch?.result;
    return {
      treeId, selectedId, connected: new Set(family ? [...family.parents, ...family.partners, ...family.children].map(({ person }) => person.id) : []),
      branch: result && result.personIds.length > 1 ? { people: new Set(result.personIds), links: new Set(result.edges.map((edge) => `parent:${edge.parentId}:${edge.childId}`)) } : null,
      growing, arrived,
    };
  }, [treeId, selectedId, families, currentBranch, growing, arrived]);
  // Only the selected node changes identity, so React Flow skips the rest.
  const nodes = useMemo(() => graph?.nodes.map((node) => node.id === selectedId ? { ...node, selected: true, domAttributes: { ...node.domAttributes, "aria-pressed": true } } : node) ?? [], [graph, selectedId]);

  async function onRelativeSaved({ id, values }: AddedRelative) {
    // The write is already committed: whatever happens from here on is never shown as a failed save.
    setEditing(null);
    const known = new Set(data.partners.map((pair) => pair.id));
    if (values.personMode === "new") setArrived(id);
    const updated = await reload();
    if (!updated || !root.current) return;
    select({ personId: id, mode: null, generations }, { focus: true });
    const fullName = updated.people.find((person) => person.id === id)?.displayName ?? values.person.displayName;
    const name = fullName.length > 48 ? `${fullName.slice(0, 45).trimEnd()}…` : fullName;
    const link = updated.partners.find((pair) => !known.has(pair.id) && [pair.personAId, pair.personBId].every((person) => person === id || person === values.anchorId));
    const undo = async () => {
      const results: ActionResult[] = [];
      if (values.personMode === "new") results.push(await deletePersonAction({ treeId, personId: id }).catch(() => offline));
      else if (values.relationship === "partner") results.push(link ? await deletePartnershipAction({ treeId, partnershipId: link.id }).catch(() => offline) : { ok: false, message: "Ese vínculo ya no existe." });
      else for (const parentId of values.relationship === "parent" ? [id] : [values.anchorId, values.otherParentId].filter(Boolean)) {
        results.push(await deleteParentChildAction({ treeId, parentId, childId: values.relationship === "parent" ? values.anchorId : id }).catch(() => offline));
      }
      const failure = results.find((result) => !result.ok);
      const refreshed = await reload();
      if (failure && !failure.ok) return toast(failure.message, { tone: "error" });
      toast(values.personMode === "new" ? `${name} ya no está en el árbol.` : `Quitaste el vínculo con ${name}.`);
      if (refreshed?.people.some((person) => person.id === values.anchorId)) select({ personId: values.anchorId, mode: null, generations }, { history: "replace" });
    };
    toast(values.personMode === "new" ? `${name} ya está en el árbol.` : `Uniste a ${name} con su familia.`, { key: "tree-added", action: { label: "Deshacer", onClick: () => void undo() } });
  }

  function openEditor(kind: RelativeKind) {
    dismissToast("tree-added"); // It would cover the form's buttons.
    setEditing(kind);
  }

  function onCanvasKeyDown(event: ReactKeyboardEvent) {
    const id = (event.target as HTMLElement).closest<HTMLElement>(".react-flow__node[data-id]")?.dataset.id;
    if (!id || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(id, true); return; }
    const here = positionOf(id);
    if (!here || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const family = families.of(id);
    const siblings = family.parents.flatMap(({ person }) => families.of(person.id).children);
    const candidates = event.key === "ArrowUp" ? family.parents : event.key === "ArrowDown" ? family.children : [...family.partners, ...siblings];
    const side = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const next = candidates.flatMap(({ person }) => { const position = positionOf(person.id); return person.id !== id && position && (!side || Math.sign(position.x - here.x) === side) ? [{ id: person.id, position }] : []; })
      .sort((a, b) => Math.abs(a.position.x - here.x) - Math.abs(b.position.x - here.x))[0];
    if (!next) return;
    if (!isInside(next.position, getViewport(), area())) void setViewport(viewportOn(cardCentre(next.position), area(), getViewport().zoom), { duration: travel() / 2 });
    focusCard(next.id);
  }

  const found = currentBranch?.result ? currentBranch.result.personIds.length - 1 : null;
  const branchStatus = !mode || !selected || !currentBranch ? "" : found === null ? "No pudimos mostrar esta rama." : !found ? `Todavía no hay ${branchNames[mode]} en el árbol.` : `Se muestran ${found} ${branchNames[mode]} de ${selected.displayName}.`;
  const setMode = (next: BranchMode | null) => { select({ personId: selectedId, mode: next, generations }, { history: "replace", move: !next }); };

  return <section ref={root} aria-label="Árbol interactivo" className={`relative isolate ${fullHeight} overflow-hidden bg-canvas`}>
    {!canEdit && <p className="sr-only">Tienes acceso de lectura a este árbol.</p>}
    <div ref={controls} className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start gap-2 *:pointer-events-auto md:inset-x-4 md:top-4 md:gap-3 md:data-[panel=true]:right-104" data-panel={!!selected}>
      <TreeSearch treeId={treeId} people={data.people} onPick={(id) => choose(id, true)} className={`z-10 w-full md:w-76 ${selected ? "max-md:hidden" : ""}`} />
      {selected && <TreeBranchControl className="max-sm:w-full" name={selected.displayName} mode={mode} generations={generations} status={branchStatus} quiet={found !== 0 && !(currentBranch && found === null)} failed={!!currentBranch && found === null}
        onMode={setMode} onGenerations={(next) => select({ personId: selectedId, mode, generations: next }, { history: "replace", move: false })} onRetry={() => setBranchAttempt((value) => value + 1)} />}
    </div>
    {selected && <TreePersonPanel treeId={treeId} person={selected} family={families.of(selected.id)} canEdit={canEdit} headingRef={heading} expanded={sheetOpen} onExpandedChange={setSheetOpen}
      profileHref={profilePath(treeId, selected.id, { focus: selected.id, mode, generations, guide: false })}
      onSelect={(id) => choose(id, true)} onAdd={openEditor} onClose={deselect} onLeave={saveViewport} />}
    <div ref={stageRef} className="absolute inset-0" onKeyDown={onCanvasKeyDown}>
      {graph && firstViewport && <TreeView.Provider value={view}>
        <ReactFlow<FamilyNode, FamilyEdge> aria-label="Lienzo del árbol" className="animate-in fade-in-0 duration-300 bg-canvas! [&_.react-flow\_\_node]:outline-none [&_.react-flow\_\_attribution]:bg-transparent! [&_.react-flow\_\_attribution_a]:text-muted-foreground!"
          nodes={nodes} edges={graph.edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} defaultViewport={firstViewport} minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM}
          onlyRenderVisibleElements onMoveEnd={saveViewport} onNodeClick={(_, node) => choose(node.id)} onPaneClick={deselect}
          nodesDraggable={false} nodesConnectable={false} edgesFocusable={false} elementsSelectable={false} zoomOnDoubleClick={false} autoPanOnNodeFocus={false}
          deleteKeyCode={null} selectionKeyCode={null} multiSelectionKeyCode={null} panActivationKeyCode={null} ariaLabelConfig={ariaLabels} attributionPosition="bottom-left">
          <Background color="var(--canvas-dot)" gap={24} size={1.5} />
          {selected && canEdit && !editing && <TreeAddButtons graph={graph} personId={selected.id} name={selected.displayName} family={families.of(selected.id)}
            hint={hint && data.people.length === 1} onAdd={openEditor} onDismissHint={() => setHint(false)} />}
        </ReactFlow>
      </TreeView.Provider>}
    </div>
    <TreeZoomControl canEdit={canEdit} minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM} onFit={() => fit()} className={`absolute right-3 bottom-3 z-10 transition-[right] duration-200 md:bottom-4 ${selected ? "max-md:hidden md:right-104" : "md:right-4"}`}
      onZoom={(factor) => void zoomTo(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, getViewport().zoom * factor)), { duration: travel() / 2 })} />
    {selected && canEdit && editing && <TreeRelativeEditor key={`${selected.id}:${editing}`} treeId={treeId} anchor={selected} relationship={editing} mayLeave={mayLeaveEditor} families={families} onClose={() => setEditing(null)} onSaved={(added) => void onRelativeSaved(added)} />}
  </section>;
}
