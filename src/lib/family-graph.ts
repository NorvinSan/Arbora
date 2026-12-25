import type { Edge, Node } from "@xyflow/react";
import { layoutFamily, type Point } from "@/lib/family-layout";
import type { LifeStatus, RelationType, WhereaboutsStatus } from "@/lib/labels";

export type FamilyPerson = {
  id: string; displayName: string; lifeStatus: LifeStatus; whereaboutsStatus: WhereaboutsStatus;
  otherNames?: string | null; profileMediaId?: string | null; birthYear?: number | null; deathYear?: number | null;
};
export type FamilyGraphData = {
  people: FamilyPerson[];
  parents: { parentId: string; childId: string; relationType?: RelationType }[];
  partners: { id?: string; personAId: string; personBId: string }[];
};

export type FamilyNode = Node<{ person: FamilyPerson }, "person">;
/** `points` are canvas coordinates: the layout decides the whole route, not React Flow's handles. */
export type FamilyEdge = Edge<{ points: Point[]; kind: RelationType | "partner" }, "family" | "partnerArc">;
export type FamilyGraph = { nodes: FamilyNode[]; edges: FamilyEdge[]; topologyKey: string };

export const NODE_WIDTH = 144;
export const NODE_HEIGHT = 160;
export const PARTNER_GAP = 44;

const relationNote: Record<RelationType, string> = { biological: "", adoptive: " (adopción)", other: " (vínculo no especificado)" };
// Known in advance, so lines and cards exist before the browser measures anything.
const handles = [
  { type: "target" as const, position: "top" as never, x: NODE_WIDTH / 2, y: 0, width: 1, height: 1 },
  { type: "source" as const, position: "bottom" as never, x: NODE_WIDTH / 2, y: NODE_HEIGHT, width: 1, height: 1 },
];

/** Keeps a card at the same place on screen when the tree is rearranged around it. */
export function viewportKeepingNode(viewport: { x: number; y: number; zoom: number }, before: { x: number; y: number }, after: { x: number; y: number }) {
  return { x: viewport.x + (before.x - after.x) * viewport.zoom, y: viewport.y + (before.y - after.y) * viewport.zoom, zoom: viewport.zoom };
}

const pairKey = (a: string, b: string) => a < b ? `${a}:${b}` : `${b}:${a}`;

/** Changes exactly when card positions may change: people, links or the birth years that order siblings. */
export function familyTopologyKey(data: FamilyGraphData) {
  const text = [
    ...data.people.map((person) => `${person.id} ${person.birthYear ?? ""}`).sort(), "|",
    ...data.parents.map(({ parentId, childId, relationType }) => `${parentId}:${childId}:${relationType ?? "biological"}`).sort(), "|",
    ...data.partners.map(({ personAId, personBId }) => pairKey(personAId, personBId)).sort(),
  ].join();
  // Short enough for session storage: two 32-bit FNV-style hashes.
  let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x01000193); b = Math.imul(b ^ code, 0x5bd1e995);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function layoutFamilyGraph(data: FamilyGraphData): FamilyGraph {
  const people = new Map(data.people.map((person) => [person.id, person]));
  const valid = (a: string, b: string) => a !== b && people.has(a) && people.has(b);
  const parents = new Map<string, { parentId: string; childId: string; relationType: RelationType }>();
  for (const { parentId, childId, relationType = "biological" } of data.parents) {
    if (valid(parentId, childId) && !parents.has(`${parentId}:${childId}`)) parents.set(`${parentId}:${childId}`, { parentId, childId, relationType });
  }
  // A couple with several periods (they separated and came back) is still one line.
  const partners = new Map(data.partners.filter((pair) => valid(pair.personAId, pair.personBId)).map((pair) => [pairKey(pair.personAId, pair.personBId), pair]));
  const { position, parentRoutes, partnerRoutes } = layoutFamily({
    people: data.people, parents: [...parents.values()], partners: [...partners.values()],
    card: { width: NODE_WIDTH, height: NODE_HEIGHT, partnerGap: PARTNER_GAP },
  });

  const nodes: FamilyNode[] = data.people.map((person) => ({
    id: person.id, type: "person", position: position.get(person.id)!, data: { person },
    width: NODE_WIDTH, height: NODE_HEIGHT, handles, ariaLabel: person.displayName, ariaRole: "button", domAttributes: { "aria-pressed": false, "aria-roledescription": "persona" },
  }));
  const name = (id: string) => people.get(id)!.displayName;
  const edges: FamilyEdge[] = [];
  for (const [key, { parentId, childId, relationType }] of parents) edges.push({
    id: `parent:${key}`, source: parentId, target: childId, type: "family", zIndex: 0,
    data: { points: parentRoutes.get(key)!, kind: relationType },
    ariaLabel: `${name(parentId)}, madre o padre de ${name(childId)}${relationNote[relationType]}`,
  });
  for (const [key, { personAId, personBId }] of partners) {
    const route = partnerRoutes.get(key) ?? partnerRoutes.get(key.split(":").reverse().join(":"))!;
    edges.push({
      id: `partner:${key}`, source: route.left, target: route.left === personAId ? personBId : personAId,
      type: route.arc ? "partnerArc" : "family", zIndex: 1, data: { points: route.points, kind: "partner" },
      ariaLabel: `${name(personAId)} y ${name(personBId)}, pareja`,
    });
  }
  return { nodes, edges, topologyKey: familyTopologyKey(data) };
}
