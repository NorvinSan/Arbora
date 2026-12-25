"use client";

import { createContext, memo, useContext, type CSSProperties } from "react";
import { BaseEdge, Handle, Position, useStore, type EdgeProps, type NodeProps } from "@xyflow/react";
import { cn } from "cn";
import { PersonPortrait } from "@/components/person-portrait";
import type { FamilyEdge, FamilyNode } from "@/lib/family-graph";
import { lifeYears, personSummary } from "@/lib/labels";

/** What is selected or explored. A context, so choosing somebody does not rebuild thousands of nodes. */
export const TreeView = createContext<{ treeId: string; selectedId: string | null; connected: Set<string>; branch: { people: Set<string>; links: Set<string> } | null;
  /** While the tree opens: where each height falls on screen, so it grows from the top down. */ growing: { y: number; zoom: number; height: number } | null; /** Somebody just added. */ arrived: string | null }>({
  treeId: "", selectedId: null, connected: new Set(), branch: null, growing: null, arrived: null,
});

const growthDelay = ({ y, zoom, height }: { y: number; zoom: number; height: number }, at: number) => `${Math.round(Math.min(1, Math.max(0, (at * zoom + y) / height)) * 500)}ms`;

/** 0 full card · 1 and 2 portrait and first name, larger as the tree gets farther · 3 portrait only. */
const useDistance = () => useStore((state) => { const zoom = state.transform[2]; return zoom >= 0.55 ? 0 : zoom >= 0.36 ? 1 : zoom >= 0.22 ? 2 : 3; });

const PersonCard = memo(function PersonCard({ id, data: { person }, positionAbsoluteY }: NodeProps<FamilyNode>) {
  const { treeId, selectedId, connected, branch, growing, arrived } = useContext(TreeView);
  const distance = useDistance();
  const selected = id === selectedId;
  // One line, so a two-line name never touches the portrait; the panel has the years as well.
  // A new tree would otherwise say "Sin fechas" on every card.
  const summary = person.whereaboutsStatus === "missing" ? "Paradero desconocido"
    : lifeYears(person) || person.lifeStatus !== "unknown" ? personSummary(person) : "";
  return <div data-card title={person.displayName} style={growing ? { animationDelay: growthDelay(growing, positionAbsoluteY) } : undefined} className={cn(
    "flex size-full cursor-pointer flex-col items-center overflow-hidden rounded-2xl border border-border-strong/35 bg-surface text-center transition-[background-color,border-color,box-shadow,opacity] duration-200 hover:border-primary hover:shadow-float",
    "in-[.react-flow__node:focus-visible]:outline-3 in-[.react-flow__node:focus-visible]:outline-offset-4 in-[.react-flow__node:focus-visible]:outline-ring",
    connected.has(id) && "border-primary",
    selected && "border-ink bg-ink text-on-ink shadow-float ring-4 ring-primary/30 hover:border-ink",
    branch && !branch.people.has(id) && "opacity-25",
    growing && "animate-in fade-in-0 zoom-in-75 fill-mode-both animation-duration-[400ms] ease-out",
    id === arrived && "animate-in fade-in-0 zoom-in-50 fill-mode-both animation-duration-[500ms] ease-[cubic-bezier(0.2,0.9,0.25,1.3)]",
    distance === 0 ? "px-2 pt-3" : distance === 3 ? "justify-center p-1.5" : "justify-center gap-1 px-1",
  )}>
    <Handle type="target" position={Position.Top} isConnectable={false} className="pointer-events-none! opacity-0!" />
    <PersonPortrait treeId={treeId} mediaId={person.profileMediaId} name={person.displayName} sizes="128px"
      className={["size-17", "size-24", "size-24", "size-full rounded-xl"][distance]} />
    {distance === 0 ? <div className="flex w-full flex-1 flex-col justify-center pb-1">
      <p className="line-clamp-2 w-full font-heading text-base leading-[1.15] font-medium [overflow-wrap:anywhere]">{person.displayName}</p>
      {summary && <p className={cn("-mx-1.5 mt-1 self-stretch truncate text-xs leading-tight", selected ? "text-on-ink-muted" : "text-muted-foreground")}>{summary}</p>}
    </div> : distance < 3 && <p className={cn("w-full truncate font-heading leading-none font-medium", distance === 1 ? "py-1 text-[2rem]" : "pb-2 text-[2.75rem]")}>{person.displayName.trim().split(/\s+/)[0]}</p>}
    <Handle type="source" position={Position.Bottom} isConnectable={false} className="pointer-events-none! opacity-0!" />
  </div>;
});

export const edgeStyles = {
  biological: { stroke: "var(--edge-parent)" },
  other: { stroke: "var(--edge-parent)", dash: [16, 4] },
  adoptive: { stroke: "var(--edge-adoptive)", dash: [6, 5] },
  partner: { stroke: "var(--edge-partner)", dash: [9, 3, 2, 3] },
} satisfies Record<string, { stroke: string; dash?: number[] }>;

/** Straight segments with softened corners. */
export function roundedPath(points: [number, number][], radius = 12) {
  const clean = points.filter((point, i) => !i || Math.abs(point[0] - points[i - 1][0]) + Math.abs(point[1] - points[i - 1][1]) > 0.5);
  return clean.map((point, i) => {
    if (!i || i === clean.length - 1) return `${i ? "L" : "M"}${point.join(" ")}`;
    const towards = (other: [number, number]) => {
      const length = Math.hypot(other[0] - point[0], other[1] - point[1]), cut = Math.min(radius, length / 2) / length;
      return `${point[0] + (other[0] - point[0]) * cut} ${point[1] + (other[1] - point[1]) * cut}`;
    };
    return `L${towards(clean[i - 1])}Q${point.join(" ")} ${towards(clean[i + 1])}`;
  }).join("");
}

const FamilyLine = memo(function FamilyLine({ id, source, target, data }: EdgeProps<FamilyEdge>) {
  const { selectedId, branch, growing } = useContext(TreeView);
  const scale = [1, 1.6, 2.6, 4][useDistance()];
  const { points, kind } = data!;
  const style: { stroke: string; dash?: number[] } = edgeStyles[kind];
  const shown = !branch || (kind === "partner" ? branch.people.has(source) && branch.people.has(target) : branch.links.has(id));
  const direct = source === selectedId || target === selectedId;
  // Solid lines are drawn; a dashed one would lose its dashes, so it fades in.
  const drawn = growing && !style.dash;
  return <BaseEdge path={roundedPath(points)} interactionWidth={0} pathLength={drawn ? 1 : undefined}
    className={growing ? drawn ? "draw-line" : "animate-in fade-in-0 fill-mode-both" : undefined} style={{
    ...growing && ({ animationDelay: growthDelay(growing, points[0][1]), animationDuration: "500ms" } satisfies CSSProperties),
    stroke: style.stroke, strokeWidth: (direct ? 3 : 1.75) * scale, strokeDasharray: style.dash?.map((part) => part * scale).join(" "),
    opacity: shown ? 1 : 0.15, transition: "opacity 200ms, stroke-width 200ms",
  }} />;
});

export const nodeTypes = { person: PersonCard };
export const edgeTypes = { family: FamilyLine, partnerArc: FamilyLine };
