import type { Viewport } from "@xyflow/react";
import { NODE_HEIGHT, NODE_WIDTH, type FamilyGraph } from "@/lib/family-graph";
import type { Families } from "@/components/tree-family";

export const MIN_ZOOM = 0.15, MAX_ZOOM = 1.8;
/** From this width the person panel sits beside the tree; below it is a bottom sheet. */
const PANEL_FROM = 768, PANEL_WIDTH = 380;

/** `bar`: height of the controls at the top; `sheet`: height of the person panel. */
export type Stage = { width: number; height: number; bar: number; sheet: number };
type Area = { left: number; top: number; width: number; height: number };

/** The part of the canvas that no floating control covers. */
export function freeArea({ width, height, bar, sheet }: Stage, selected: boolean): Area {
  const phone = width < PANEL_FROM, side = phone ? 14 : 28;
  const top = bar + (phone ? 28 : 34), bottom = phone && selected ? Math.min(sheet, height * 0.45) + 20 : 76;
  const right = !phone && selected ? PANEL_WIDTH + 32 : side;
  return { left: side, top, width: Math.max(80, width - side - right), height: Math.max(80, height - top - bottom) };
}

export function viewportOn(point: { x: number; y: number }, area: Area, zoom: number): Viewport {
  return { x: area.left + area.width / 2 - point.x * zoom, y: area.top + area.height / 2 - point.y * zoom, zoom };
}

export const cardCentre = (position: { x: number; y: number }) => ({ x: position.x + NODE_WIDTH / 2, y: position.y + NODE_HEIGHT / 2 });

export function viewportFitting(positions: { x: number; y: number }[], area: Area): Viewport {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of positions) { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + NODE_WIDTH); bottom = Math.max(bottom, y + NODE_HEIGHT); }
  const zoom = Math.max(MIN_ZOOM, Math.min(area.width / (right - left), area.height / (bottom - top), 1.1));
  return viewportOn({ x: (left + right) / 2, y: (top + bottom) / 2 }, area, zoom);
}

export function isInside({ x, y }: { x: number; y: number }, { x: left, y: top, zoom }: Viewport, area: Area) {
  const from = { x: x * zoom + left, y: y * zoom + top };
  return from.x >= area.left - 8 && from.y >= area.top - 8 && from.x + NODE_WIDTH * zoom <= area.left + area.width + 8 && from.y + NODE_HEIGHT * zoom <= area.top + area.height + 8;
}

/** Where to begin: a saved place, the selected person, everybody if they can be read, or somebody at the heart of the family. */
export function openingViewport(graph: FamilyGraph, families: Families, stage: Stage, selectedId: string | null) {
  const area = freeArea(stage, !!selectedId), phone = stage.width < PANEL_FROM;
  const selected = graph.nodes.find((node) => node.id === selectedId);
  if (selected) return viewportOn(cardCentre(selected.position), area, phone ? 0.9 : 1);
  const everyone = viewportFitting(graph.nodes.map((node) => node.position), area);
  if (everyone.zoom >= (phone ? 0.85 : 0.4)) return everyone;
  const ties = (id: string) => { const family = families.of(id); return Math.min(2, family.parents.length) * 2 + Math.min(2, family.partners.length) * 2 + Math.min(4, family.children.length); };
  const heart = graph.nodes.reduce((best, node) => ties(node.id) > ties(best.id) ? node : best);
  return viewportOn(cardCentre(heart.position), area, phone ? 0.9 : 0.8);
}
