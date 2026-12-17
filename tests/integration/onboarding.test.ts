import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

test("primer árbol y tres generaciones guiadas: permisos y vínculos sin duplicados", { timeout: 60_000 }, async () => {
  const url = process.env.DATABASE_URL;
  assert.ok(url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Se requiere PostgreSQL local.");
  const { createTree, addPerson } = await import("../../src/lib/tree-mutations");
  const { addRelative } = await import("../../src/lib/tree-relative");
  const { getAccessibleTrees } = await import("../../src/lib/trees");
  const { getAccessibleTreeGraph } = await import("../../src/lib/tree-graph-data");
  const { addPersonSchema, addRelativeSchema, createTreeSchema } = await import("../../src/lib/tree-form-schemas");
  const pool = new Pool({ connectionString: url });
  const [owner, viewer] = [randomUUID(), randomUUID()];
  let treeId: string | undefined;
  try {
    for (const id of [owner, viewer]) await pool.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, "Test", `${id}@example.invalid`]);
    assert.equal((await getAccessibleTrees(owner)).length, 0);
    const tree = await createTree(owner, createTreeSchema.parse({ name: "  Mi familia  ", description: "" }));
    assert.equal(tree.ok, true);
    if (!tree.ok) return;
    treeId = tree.id;
    assert.equal((await getAccessibleTrees(owner))[0].name, "Mi familia");
    assert.equal((await getAccessibleTreeGraph(owner, treeId))?.people.length, 0);

    await pool.query("insert into tree_collaborator (tree_id, user_id, role) values ($1, $2, 'viewer')", [treeId, viewer]);
    const firstInput = addPersonSchema.parse({ treeId, displayName: " Ana ", givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown" });
    assert.equal((await addPerson(viewer, firstInput)).ok, false, "Un lector no puede crear la primera persona.");
    const first = await addPerson(owner, firstInput);
    assert.equal(first.ok, true);
    if (!first.ok) return;

    const relativeInput = (anchorId: string, relationship: "parent" | "child" | "partner", displayName: string) => addRelativeSchema.parse({
      treeId, anchorId, relationship, personMode: "new", existingId: "",
      person: { displayName, givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown" },
      relationType: "other", kind: "partnership", startDate: "", endDate: "",
    });
    assert.equal((await addRelative(viewer, relativeInput(first.id, "parent", "No permitido"))).ok, false);
    const parent = await addRelative(owner, relativeInput(first.id, "parent", "Madre"));
    const child = await addRelative(owner, relativeInput(first.id, "child", "Hija"));
    const partner = await addRelative(owner, relativeInput(first.id, "partner", "Pareja"));
    assert.ok(parent.ok && child.ok && partner.ok);
    if (!child.ok) return;
    const graph = await getAccessibleTreeGraph(owner, treeId);
    assert.deepEqual(graph?.people.map((person) => person.displayName).sort(), ["Ana", "Hija", "Madre", "Pareja"]);
    assert.equal(graph?.parents.length, 2);
    assert.equal(graph?.partners.length, 1);
    assert.equal((await getAccessibleTreeGraph(viewer, treeId))?.people.length, 4);
    const duplicate = await addRelative(owner, addRelativeSchema.parse({ ...relativeInput(first.id, "child", "Hija"), personMode: "existing", existingId: child.id }));
    assert.equal(duplicate.ok, false);
    assert.equal((await getAccessibleTreeGraph(owner, treeId))?.people.length, 4, "Un vínculo duplicado no crea otra persona.");
  } finally {
    if (treeId) await pool.query("delete from family_tree where id = $1", [treeId]);
    await pool.query('delete from "user" where id = any($1::text[])', [[owner, viewer]]);
    await pool.end();
  }
});
