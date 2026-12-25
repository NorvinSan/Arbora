import assert from "node:assert/strict";
import { test } from "node:test";
import { layoutFamilyGraph, viewportKeepingNode, NODE_HEIGHT, NODE_WIDTH, PARTNER_GAP, type FamilyGraph, type FamilyGraphData } from "../src/lib/family-graph";

const person = (id: string) => ({ id, displayName: id, lifeStatus: "unknown" as const, whereaboutsStatus: "unknown" as const });

const people = (names: string) => names.split(" ").map(person);
const links = (parents: string, children: string, relationType?: "biological" | "adoptive" | "other") =>
  children.split(" ").flatMap((childId) => parents.split(" ").map((parentId) => ({ parentId, childId, relationType })));
const couple = (personAId: string, personBId: string) => ({ personAId, personBId });
const at = (graph: FamilyGraph, id: string) => graph.nodes.find((node) => node.id === id)!.position;
const route = (graph: FamilyGraph, id: string) => graph.edges.find((edge) => edge.id === id)!.data!.points;

function assertNoOverlaps({ nodes }: FamilyGraph) {
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i].position, b = nodes[j].position;
    assert.ok(a.x + NODE_WIDTH <= b.x || b.x + NODE_WIDTH <= a.x || a.y + NODE_HEIGHT <= b.y || b.y + NODE_HEIGHT <= a.y, `${nodes[i].id} y ${nodes[j].id} se superponen`);
  }
}

/** Length that two routes run on top of each other. */
function sharedLength(a: [number, number][], b: [number, number][]) {
  let total = 0;
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) for (const axis of [0, 1]) {
    const other = 1 - axis;
    if (new Set([a[i - 1][axis], a[i][axis], b[j - 1][axis], b[j][axis]]).size > 1) continue;
    total += Math.max(0, Math.min(Math.max(a[i - 1][other], a[i][other]), Math.max(b[j - 1][other], b[j][other])) - Math.max(Math.min(a[i - 1][other], a[i][other]), Math.min(b[j - 1][other], b[j][other])));
  }
  return total;
}

const family: FamilyGraphData = {
  people: ["grandmother", "grandfather", "mother", "father", "daughter", "son"].map(person),
  parents: [
    { parentId: "grandmother", childId: "mother" }, { parentId: "grandfather", childId: "mother" },
    { parentId: "mother", childId: "daughter" }, { parentId: "father", childId: "daughter" },
    { parentId: "mother", childId: "son" }, { parentId: "father", childId: "son" },
  ],
  partners: [
    { personAId: "grandmother", personBId: "grandfather" },
    { personAId: "mother", personBId: "father" },
  ],
};

test("ordena tres generaciones y mantiene a las parejas juntas", () => {
  const { nodes, edges } = layoutFamilyGraph(family);
  const positions = new Map(nodes.map((node) => [node.id, node.position]));
  assert.equal(nodes.length, 6);
  assert.equal(edges.filter((edge) => edge.id.startsWith("parent:")).length, 6);
  assert.equal(edges.filter((edge) => edge.id.startsWith("partner:")).length, 2);
  assert.equal(positions.get("grandmother")!.y, positions.get("grandfather")!.y);
  assert.equal(positions.get("mother")!.y, positions.get("father")!.y);
  assert.equal(positions.get("daughter")!.y, positions.get("son")!.y);
  assert.ok(positions.get("grandmother")!.y < positions.get("mother")!.y);
  assert.ok(positions.get("mother")!.y < positions.get("daughter")!.y);
  assert.ok(Math.abs(Math.abs(positions.get("mother")!.x - positions.get("father")!.x) - NODE_WIDTH - PARTNER_GAP) < 0.001);
});

test("una pareja con varios períodos solo dibuja una línea, sin perder sus vínculos parentales", () => {
  const { nodes, edges } = layoutFamilyGraph({
    ...family,
    parents: [...family.parents, family.parents[0]],
    partners: [...family.partners, { personAId: "father", personBId: "mother" }],
  });
  assert.equal(nodes.length, 6);
  assert.equal(edges.filter((edge) => edge.id.startsWith("parent:")).length, 6);
  assert.equal(edges.filter((edge) => edge.id.startsWith("partner:")).length, 2);
  assert.ok(edges.some((edge) => edge.source === "mother" && edge.target === "daughter"));
  assert.ok(edges.some((edge) => edge.source === "father" && edge.target === "daughter"));
});

test("árbol sin personas no genera conexiones", () => {
  const result = layoutFamilyGraph({ people: [], parents: [], partners: [] });
  assert.deepEqual({ nodes: result.nodes, edges: result.edges }, { nodes: [], edges: [] });
});

test("múltiples parejas y medios hermanos conservan generaciones, conexiones y nodos separados", () => {
  const data: FamilyGraphData = {
    people: ["grandmother", "grandfather", "mother", "firstPartner", "secondPartner", "thirdPartner", "firstChild", "secondChild"].map(person),
    parents: [
      { parentId: "grandmother", childId: "mother" }, { parentId: "grandfather", childId: "mother" },
      { parentId: "mother", childId: "firstChild" }, { parentId: "firstPartner", childId: "firstChild" },
      { parentId: "mother", childId: "secondChild" }, { parentId: "secondPartner", childId: "secondChild" },
    ],
    partners: [
      { personAId: "grandmother", personBId: "grandfather" },
      { personAId: "mother", personBId: "firstPartner" },
      { personAId: "mother", personBId: "secondPartner" },
      { personAId: "mother", personBId: "thirdPartner" },
    ],
  };
  const graph = layoutFamilyGraph(data), { nodes, edges } = graph;
  const positions = new Map(nodes.map((node) => [node.id, node.position]));
  assert.equal(edges.filter((edge) => edge.id.startsWith("parent:")).length, 6);
  assert.equal(edges.filter((edge) => edge.id.startsWith("partner:")).length, 4);
  assert.ok(edges.some((edge) => edge.type === "partnerArc"));
  assert.ok(positions.get("grandmother")!.y < positions.get("mother")!.y);
  assert.ok(positions.get("mother")!.y < positions.get("firstChild")!.y);
  assert.equal(positions.get("firstChild")!.y, positions.get("secondChild")!.y);
  assertNoOverlaps(graph);
});

test("el diagrama sigue sin solapamientos tras añadir padre, hijo y pareja con nombres largos", () => {
  const updated: FamilyGraphData = {
    people: [...family.people, { ...person("newParent"), displayName: "Nombre compuesto extremadamente largo de una persona" }, person("newChild"), person("newPartner")],
    parents: [...family.parents, { parentId: "newParent", childId: "mother" }, { parentId: "daughter", childId: "newChild" }],
    partners: [...family.partners, { personAId: "daughter", personBId: "newPartner" }],
  };
  const graph = layoutFamilyGraph(updated), { edges } = graph;
  assert.equal(edges.length, family.parents.length + family.partners.length + 3);
  assertNoOverlaps(graph);
});

test("una reorganización conserva zoom y posición visual de la persona seleccionada", () => {
  const before = { x: 120, y: 80 }, after = { x: 340, y: 190 };
  const viewport = { x: -10, y: 22, zoom: 0.75 };
  const result = viewportKeepingNode(viewport, before, after);
  assert.equal(result.zoom, viewport.zoom);
  assert.equal(after.x * result.zoom + result.x, before.x * viewport.zoom + viewport.x);
  assert.equal(after.y * result.zoom + result.y, before.y * viewport.zoom + viewport.y);
});

test("ediciones de datos personales conservan coordenadas; cambiar vínculos recalcula el layout", () => {
  const before = layoutFamilyGraph(family);
  const renamed = layoutFamilyGraph({ ...family, people: family.people.map((member) => ({ ...member, displayName: `Otro ${member.displayName}`, lifeStatus: "living" })) });
  assert.deepEqual(renamed.nodes.map((node) => node.position), before.nodes.map((node) => node.position));
  assert.equal(renamed.nodes[0].data.person.displayName, "Otro grandmother");
  assert.equal(renamed.topologyKey, before.topologyKey);
  const reorderedNames = layoutFamilyGraph({ ...family, people: family.people.map((member) => ({ ...member, displayName: member.id === "mother" ? "Zeta" : "Alfa" })) });
  for (const edge of reorderedNames.edges.filter((link) => link.id.startsWith("partner:"))) {
    const source = reorderedNames.nodes.find((node) => node.id === edge.source)!;
    const target = reorderedNames.nodes.find((node) => node.id === edge.target)!;
    assert.ok(source.position.x < target.position.x, "una edición de nombre no invierte la conexión de pareja");
  }
  const changed = layoutFamilyGraph({ ...family, parents: family.parents.slice(1) });
  assert.notEqual(changed.topologyKey, before.topologyKey);
  assert.equal(changed.edges.length, before.edges.length - 1);
});

test("los hijos de una pareja bajan de su punto de unión y los de una sola persona, de ella", () => {
  const graph = layoutFamilyGraph({
    people: people("mother father shared alone"), partners: [couple("mother", "father")],
    parents: [...links("mother father", "shared"), ...links("mother", "alone")],
  });
  const [mother, father] = [at(graph, "mother"), at(graph, "father")];
  const union = [(mother.x + father.x + NODE_WIDTH) / 2, mother.y + NODE_HEIGHT / 2];
  assert.deepEqual(route(graph, "parent:mother:shared")[0], union);
  assert.deepEqual(route(graph, "parent:father:shared")[0], union);
  assert.deepEqual(route(graph, "parent:mother:alone")[0], [mother.x + NODE_WIDTH / 2, mother.y + NODE_HEIGHT]);
  assert.equal(sharedLength(route(graph, "parent:mother:shared"), route(graph, "parent:mother:alone")), 0);
  for (const child of ["shared", "alone"]) assert.deepEqual(route(graph, `parent:mother:${child}`).at(-1), [at(graph, child).x + NODE_WIDTH / 2, at(graph, child).y]);
});

test("madre y padre sin relación registrada quedan juntos y sus líneas se unen", () => {
  const graph = layoutFamilyGraph({ people: people("mother father child"), partners: [], parents: links("mother father", "child") });
  assert.equal(Math.abs(at(graph, "mother").x - at(graph, "father").x), NODE_WIDTH + PARTNER_GAP);
  assert.equal(graph.edges.length, 2);
  assert.deepEqual(route(graph, "parent:mother:child").slice(1), route(graph, "parent:father:child").slice(1));
});

test("una línea adoptiva no pisa el tronco biológico, ni desde la misma pareja ni hacia el mismo hijo", () => {
  const graph = layoutFamilyGraph({
    people: people("a b own adopted birthMother"), partners: [couple("a", "b")],
    parents: [...links("a b", "own"), ...links("a b", "adopted", "adoptive"), ...links("birthMother", "adopted")],
  });
  assert.equal(sharedLength(route(graph, "parent:a:own"), route(graph, "parent:a:adopted")), 0);
  assert.equal(sharedLength(route(graph, "parent:birthMother:adopted"), route(graph, "parent:a:adopted")), 0);
  assert.match(graph.edges.find((edge) => edge.id === "parent:a:adopted")!.ariaLabel!, /^a, madre o padre de adopted \(adopción\)$/);
  assertNoOverlaps(graph);
});

test("vínculos que contradicen las generaciones no superponen tarjetas ni ponen a un hijo sobre su madre", () => {
  // A grandmother adopts her grandchild; an uncle marries his niece.
  const graph = layoutFamilyGraph({
    people: people("grandmother grandfather mother uncle child niece baby"),
    partners: [couple("grandmother", "grandfather"), couple("uncle", "niece")],
    parents: [...links("grandmother grandfather", "mother uncle"), ...links("mother", "child niece"), ...links("grandmother", "child", "adoptive"), ...links("uncle niece", "baby")],
  });
  for (const edge of graph.edges.filter((link) => link.id.startsWith("parent:"))) assert.ok(at(graph, edge.source).y < at(graph, edge.target).y, edge.id);
  assertNoOverlaps(graph);
});

test("un ciclo en los datos no bloquea el diagrama", () => {
  const graph = layoutFamilyGraph({ people: people("a b c"), partners: [couple("a", "c")], parents: [...links("a", "b"), ...links("b", "c"), ...links("c", "a")] });
  assert.equal(graph.edges.length, 4);
  assert.ok(graph.edges.every((edge) => edge.data!.points.flat().every(Number.isFinite)));
  assertNoOverlaps(graph);
});

test("un ciclo que deja a una familia sin sus primeras filas tampoco lo bloquea", () => {
  const graph = layoutFamilyGraph({ people: people("p0 p1 p3 p4"), partners: [], parents: [...links("p1", "p4"), ...links("p4", "p0"), ...links("p0", "p4"), ...links("p4", "p3"), ...links("p1", "p0")] });
  assert.equal(graph.nodes.length, 4);
  assert.ok(graph.nodes.every(({ position }) => Number.isFinite(position.x) && Number.isFinite(position.y)));
  assertNoOverlaps(graph);
});

test("mil personas con parejas, familias políticas y personas sueltas se ordenan en menos de un segundo", () => {
  const size = 1000, data: FamilyGraphData = { people: Array.from({ length: size }, (_, i) => person(`p${i}`)), parents: [], partners: [] };
  for (let i = 0; i + 1 < size - 20; i += 2) {
    data.partners.push(couple(`p${i}`, `p${i + 1}`));
    if (i > 1) data.parents.push(...links(`p${Math.floor((i - 2) / 4) * 2} p${Math.floor((i - 2) / 4) * 2 + 1}`, `p${i}`));
    if (i % 7 === 0 && i > 200) data.parents.push(...links(`p${i - 101}`, `p${i + 1}`, "other"));
  }
  const start = performance.now(), graph = layoutFamilyGraph(data);
  assert.ok(performance.now() - start < 1000);
  assert.equal(graph.nodes.length, size);
  assertNoOverlaps(graph);
});
