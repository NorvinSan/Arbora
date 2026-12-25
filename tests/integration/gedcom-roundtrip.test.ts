import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

test("a tree exported from the database and imported again stores the same data", { timeout: 60_000 }, async () => {
  const url = process.env.DATABASE_URL;
  assert.ok(url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Se requiere PostgreSQL local.");
  const { exportTreeGedcom } = await import("../../src/lib/gedcom-export");
  const { importTreeGedcom } = await import("../../src/lib/gedcom-import-store");
  const { readGedcomFile } = await import("../../src/lib/gedcom-import");
  const pool = new Pool({ connectionString: url });
  const [owner, treeId, ana, luis, eva] = Array.from({ length: 5 }, () => randomUUID());
  const trees = [treeId];
  const snapshot = async (id: string) => {
    const rows = async (query: string) => (await pool.query(query, [id])).rows;
    return {
      people: await rows("select display_name, given_name, family_name, preferred_name, biography, life_status, whereabouts_status from person where tree_id = $1 order by display_name"),
      events: await rows("select p.display_name, e.type, e.title, e.description, e.place, e.year, e.month, e.day, e.qualifier from person_event e join person p on p.id = e.person_id where e.tree_id = $1 order by p.display_name, e.title"),
      parents: await rows("select a.display_name as parent, b.display_name as child, l.relation_type, l.notes from parent_child l join person a on a.id = l.parent_id join person b on b.id = l.child_id where l.tree_id = $1 order by 1, 2"),
      partners: await rows("select least(a.display_name, b.display_name) as one, greatest(a.display_name, b.display_name) as two, kind, start_year, start_month, start_qualifier, end_year, end_qualifier, notes from partnership l join person a on a.id = l.person_a_id join person b on b.id = l.person_b_id where l.tree_id = $1 order by 1, 2, kind"),
    };
  };
  try {
    await pool.query('insert into "user" (id, name, email) values ($1, $2, $3)', [owner, "Test", `${owner}@example.invalid`]);
    await pool.query("insert into family_tree (id, owner_id, name) values ($1, $2, 'Original')", [treeId, owner]);
    await pool.query(`insert into person (id, tree_id, display_name, given_name, family_name, preferred_name, biography, life_status, whereabouts_status) values
      ($1, $4, 'Yaya 👵 Ana', 'Ana', 'Ñúñez', 'Anita', E'Línea uno\\n\\nLínea dos' || chr(8232) || 'tres', 'deceased', 'known'),
      ($2, $4, 'Luis', null, null, null, null, 'living', 'missing'), ($3, $4, 'Eva', null, null, null, null, 'unknown', 'unknown')`, [ana, luis, eva, treeId]);
    for (const [index, type] of ["birth", "marriage", "move", "education", "work", "disappearance", "last_contact", "found", "other"].entries()) {
      await pool.query("insert into person_event (tree_id, person_id, type, title, description, place, year, qualifier) values ($1, $2, $3::person_event_type, $4, 'Detalle', 'León', $5, 'approximate')", [treeId, luis, type, `Título ${type}`, 1950 + index]);
    }
    await pool.query("insert into parent_child (tree_id, parent_id, child_id, relation_type, notes) values ($1, $2, $4, 'biological', 'Según el acta'), ($1, $3, $4, 'biological', null)", [treeId, ana, luis, eva]);

    const coparents = await snapshot(treeId);
    assert.equal(coparents.partners.length, 0);
    const reimport = async () => {
      const exported = await exportTreeGedcom(owner, treeId);
      assert.ok(exported);
      const parsed = await readGedcomFile(new File([exported.content], "arbol.ged"));
      assert.deepEqual([parsed.errors, parsed.warnings], [[], []]);
      const imported = await importTreeGedcom(owner, "Copia", parsed);
      assert.ok(imported.ok);
      trees.push(imported.treeId);
      return snapshot(imported.treeId);
    };
    assert.deepEqual(await reimport(), coparents);

    const [personA, personB] = [ana, luis].sort();
    await pool.query("insert into partnership (tree_id, person_a_id, person_b_id, kind, start_year, start_month, start_qualifier, end_year, end_qualifier, notes) values ($1, $2, $3, 'marriage', 1970, 6, 'after', 1980, 'before', 'Boda civil')", [treeId, personA, personB]);
    assert.deepEqual(await reimport(), await snapshot(treeId));
  } finally {
    await pool.query("delete from family_tree where id = any($1::uuid[])", [trees]);
    await pool.query('delete from "user" where id = $1', [owner]);
    await pool.end();
  }
});
