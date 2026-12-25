import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { layoutFamilyGraph, NODE_HEIGHT, NODE_WIDTH, type FamilyGraphData } from "../src/lib/family-graph";

const people = (size: number): FamilyGraphData["people"] => Array.from({ length: size }, (_, i) => ({ id: `person-${i}`, displayName: `Familiar ${i}`, lifeStatus: "unknown", whereaboutsStatus: "unknown" }));

/** Couples whose children pair up with each other's siblings: every couple has two sets of parents. */
function couples(size: number): FamilyGraphData {
  const data: FamilyGraphData = { people: people(size), parents: [], partners: [] };
  for (let group = 0; group < Math.floor(size / 2); group++) {
    const a = `person-${group * 2}`, b = `person-${group * 2 + 1}`;
    data.partners.push({ personAId: a, personBId: b });
    if (!group) continue;
    const parent = Math.floor((group - 1) / 2) * 2;
    for (const childId of [a, b]) for (const index of [parent, parent + 1]) data.parents.push({ parentId: `person-${index}`, childId });
  }
  return data;
}

/** One recorded parent per child, three children each. */
const singleParent = (size: number): FamilyGraphData => ({
  people: people(size), partners: [],
  parents: Array.from({ length: size - 1 }, (_, i) => ({ parentId: `person-${Math.floor(i / 3)}`, childId: `person-${i + 1}` })),
});

/** Closer to an import: in-laws with their own parents, second partners, adoptions, cousins who marry, loose people. */
function realistic(size: number): FamilyGraphData {
  const data: FamilyGraphData = { people: people(size), parents: [], partners: [] };
  let seed = 7, next = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = () => next < size ? `person-${next++}` : null;
  let row = Array.from({ length: Math.max(2, Math.floor(size / 60)) }, add).filter((id) => id !== null);
  while (next < size && row.length) {
    const children: string[] = [];
    for (const person of row) for (let union = 0; union < (random() < 0.15 ? 2 : 1); union++) {
      const partner = random() < 0.03 ? row[Math.floor(random() * row.length)] : add();
      if (!partner || partner === person) continue;
      if (random() < 0.8) data.partners.push({ personAId: person, personBId: partner });
      if (random() < 0.2) for (let i = 0; i < 2; i++) { const parent = add(); if (parent) data.parents.push({ parentId: parent, childId: partner }); }
      for (let i = Math.floor(random() * 4); i > 0; i--) {
        const child = add();
        if (!child) break;
        const relationType = random() < 0.05 ? "adoptive" as const : "biological" as const;
        data.parents.push({ parentId: person, childId: child, relationType }, { parentId: partner, childId: child, relationType });
        children.push(child);
      }
    }
    row = children;
  }
  return data;
}

function measure(name: string, data: FamilyGraphData) {
  const start = performance.now();
  const graph = layoutFamilyGraph(data);
  const elapsed = performance.now() - start;
  assert.equal(graph.nodes.length, data.people.length);
  const rows = new Map<number, number[]>();
  for (const { position } of graph.nodes) rows.set(position.y, [...rows.get(position.y) ?? [], position.x]);
  for (const xs of rows.values()) xs.sort((a, b) => a - b).forEach((x, i) => assert.ok(!i || x - xs[i - 1] >= NODE_WIDTH, `${name}: tarjetas superpuestas`));
  const ys = [...rows.keys()].sort((a, b) => a - b);
  console.log(`${name.padEnd(12)} ${String(data.people.length).padStart(5)} personas: ${elapsed.toFixed(0).padStart(5)} ms · ${graph.edges.length} conexiones · ${ys.length} filas · ${Math.max(...graph.nodes.map((node) => node.position.x)) + NODE_WIDTH} × ${ys.at(-1)! + NODE_HEIGHT} px`);
}

for (const size of [50, 300, 1000, 2000, 5000]) {
  measure("parejas", couples(size)); measure("un progenitor", singleParent(size)); measure("realista", realistic(size));
}
