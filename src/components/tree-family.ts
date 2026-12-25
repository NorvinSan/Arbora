import type { FamilyGraphData, FamilyPerson } from "@/lib/family-graph";
import type { RelationType } from "@/lib/labels";

export type RelativeKind = "parent" | "child" | "partner";
export type Relative = { person: FamilyPerson; relationType?: RelationType };
export type Family = { parents: Relative[]; partners: Relative[]; children: Relative[] };

const empty: Family = { parents: [], partners: [], children: [] };

/** Everyone's closest relatives, ready for the panel, the arrow keys and the "+" buttons. */
export function indexFamilies(data: FamilyGraphData) {
  const people = new Map(data.people.map((person) => [person.id, person]));
  const families = new Map<string, Family>(data.people.map((person) => [person.id, { parents: [], partners: [], children: [] }]));
  for (const { parentId, childId, relationType = "biological" } of data.parents) {
    const parent = people.get(parentId), child = people.get(childId);
    if (!parent || !child) continue;
    families.get(childId)!.parents.push({ person: parent, relationType });
    families.get(parentId)!.children.push({ person: child, relationType });
  }
  for (const { personAId, personBId } of data.partners) for (const [from, to] of [[personAId, personBId], [personBId, personAId]]) {
    const partner = people.get(to), list = families.get(from)?.partners;
    if (partner && list && !list.some((item) => item.person.id === to)) list.push({ person: partner });
  }
  for (const { children } of families.values()) children.sort((a, b) => (a.person.birthYear ?? 9999) - (b.person.birthYear ?? 9999));
  return { people, of: (id: string) => families.get(id) ?? empty };
}
export type Families = ReturnType<typeof indexFamilies>;

/** The person and everybody above or below them. */
export function lineage(families: Families, id: string, side: "parents" | "children") {
  const seen = new Set([id]), queue = [id];
  for (const current of queue) for (const { person } of families.of(current)[side]) if (!seen.has(person.id)) { seen.add(person.id); queue.push(person.id); }
  return seen;
}
