import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

let pool: Pool;
let storage: string;

before(async () => {
  const url = process.env.DATABASE_URL;
  assert.ok(url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname), "Se requiere PostgreSQL local.");
  // The storage module reads this once, so it must be set before any test imports it.
  storage = await mkdtemp(join(tmpdir(), "arbora-tree-editing-"));
  process.env.MEDIA_STORAGE_DIR = storage;
  pool = new Pool({ connectionString: url });
});
after(async () => {
  await pool?.end();
  if (storage) await rm(storage, { recursive: true, force: true });
});

const photo = (seed: number) => new File([Uint8Array.from([255, 216, 255, seed])], `foto-${seed}.jpg`, { type: "image/jpeg" });

/** Two trees of the same owner, an editor, a viewer and an outsider; everything is removed afterwards. */
async function withTrees(work: (ids: { owner: string; editor: string; viewer: string; outsider: string; treeId: string; otherTreeId: string; add: (tree: string, name: string) => Promise<string> }) => Promise<void>) {
  const [owner, editor, viewer, outsider, treeId, otherTreeId] = Array.from({ length: 6 }, () => randomUUID());
  const add = async (tree: string, name: string) => {
    const id = randomUUID();
    await pool.query("insert into person (id, tree_id, display_name) values ($1, $2, $3)", [id, tree, name]);
    return id;
  };
  try {
    for (const id of [owner, editor, viewer, outsider]) await pool.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, "Test", `${id}@example.invalid`]);
    await pool.query("insert into family_tree (id, owner_id, name, description) values ($1, $2, 'Principal', 'Antes'), ($3, $2, 'Aislado', null)", [treeId, owner, otherTreeId]);
    await pool.query("insert into tree_collaborator (tree_id, user_id, role) values ($1, $2, 'editor'), ($1, $3, 'viewer')", [treeId, editor, viewer]);
    await work({ owner, editor, viewer, outsider, treeId, otherTreeId, add });
  } finally {
    await pool.query("delete from family_tree where id in ($1, $2)", [treeId, otherTreeId]);
    await pool.query('delete from "user" where id = any($1::text[])', [[owner, editor, viewer, outsider]]);
  }
}
const count = async (table: "person" | "media" | "person_media" | "parent_child" | "partnership" | "person_event" | "family_tree", where: string, values: unknown[]) =>
  (await pool.query(`select count(*)::int as n from ${table} where ${where}`, values)).rows[0].n as number;

test("editing a person and a tree: permissions, isolation and emptied fields", { timeout: 60_000 }, () => withTrees(async ({ owner, editor, viewer, outsider, treeId, otherTreeId, add }) => {
  const { updatePerson, updateTree } = await import("../../src/lib/tree-mutations");
  const { updatePersonSchema, updateTreeSchema } = await import("../../src/lib/tree-form-schemas");
  const [target, neighbour] = [await add(treeId, "Antes"), await add(treeId, "Vecina")];
  const foreign = await add(otherTreeId, "Ajena");
  const input = (values: object = {}) => updatePersonSchema.parse({ treeId, personId: target, displayName: " Ana Paz ", givenName: "Ana", familyName: "Paz", lifeStatus: "living", whereaboutsStatus: "missing", biography: "Primera línea\nSegunda", ...values });
  const read = async (id: string) => (await pool.query("select display_name, given_name, family_name, life_status, whereabouts_status, biography from person where id = $1", [id])).rows[0];

  const untouched = await read(target);
  for (const user of [viewer, outsider]) assert.equal((await updatePerson(user, input())).ok, false);
  assert.deepEqual(await read(target), untouched);
  assert.equal((await updatePerson(editor, input())).ok, true);
  assert.deepEqual(await read(target), { display_name: "Ana Paz", given_name: "Ana", family_name: "Paz", life_status: "living", whereabouts_status: "missing", biography: "Primera línea\nSegunda" });
  assert.equal((await updatePerson(owner, input({ givenName: " ", familyName: "", biography: "" }))).ok, true);
  const emptied = await read(target);
  assert.deepEqual([emptied.given_name, emptied.family_name, emptied.biography], [null, null, null]);
  assert.equal((await read(neighbour)).display_name, "Vecina");
  assert.equal((await updatePerson(owner, input({ personId: foreign }))).ok, false, "A person is only editable through its own tree.");
  assert.equal((await read(foreign)).display_name, "Ajena");

  // A recorded death and "living" would contradict each other on cards and in exports.
  await pool.query("insert into person_event (tree_id, person_id, type, title) values ($1, $2, 'death', 'Fallecimiento')", [treeId, target]);
  for (const lifeStatus of ["living", "unknown"]) assert.equal((await updatePerson(owner, input({ lifeStatus }))).ok, false);
  assert.equal((await updatePerson(owner, input({ lifeStatus: "deceased" }))).ok, true);
  assert.equal((await read(target)).life_status, "deceased");

  const tree = (values: object = {}) => updateTreeSchema.parse({ treeId, name: " Nuevo nombre ", description: "", ...values });
  const names = async () => (await pool.query("select name, description from family_tree where id = any($1::uuid[]) order by name", [[treeId, otherTreeId]])).rows;
  for (const user of [viewer, outsider]) assert.equal((await updateTree(user, tree())).ok, false);
  assert.equal((await updateTree(editor, tree({ treeId: otherTreeId }))).ok, false);
  assert.deepEqual(await names(), [{ name: "Aislado", description: null }, { name: "Principal", description: "Antes" }]);
  assert.equal((await updateTree(editor, tree())).ok, true);
  assert.deepEqual(await names(), [{ name: "Aislado", description: null }, { name: "Nuevo nombre", description: null }]);
}));

test("deleting a person removes their links and exclusive files, and keeps shared ones", { timeout: 60_000 }, () => withTrees(async ({ owner, editor, viewer, outsider, treeId, otherTreeId, add }) => {
  const { deletePerson } = await import("../../src/lib/tree-mutations");
  const { uploadDocument, uploadPhoto, getAuthorizedMedia, getPersonPhotos } = await import("../../src/lib/person-media");
  const { mediaStorage } = await import("../../src/lib/media-storage");
  const [target, relative] = [await add(treeId, "Se elimina"), await add(treeId, "Se queda")];
  const foreign = await add(otherTreeId, "Ajena");
  const [personA, personB] = [target, relative].sort();
  await pool.query("insert into parent_child (tree_id, parent_id, child_id, relation_type) values ($1, $2, $3, 'biological')", [treeId, target, relative]);
  await pool.query("insert into partnership (tree_id, person_a_id, person_b_id, kind) values ($1, $2, $3, 'union')", [treeId, personA, personB]);
  await pool.query("insert into person_event (tree_id, person_id, type, title) values ($1, $2, 'move', 'Mudanza')", [treeId, target]);
  const upload = async (tree: string, seed: number, people: string[]) => {
    const result = await uploadPhoto(owner, tree, photo(seed), "", people);
    assert.ok(result.ok);
    const stored = await getAuthorizedMedia(owner, tree, result.id);
    assert.ok(stored);
    return { id: result.id, key: stored.storage_key };
  };
  const exclusive = await upload(treeId, 1, [target]);
  const shared = await upload(treeId, 2, [target, relative]);
  const unrelated = await upload(treeId, 3, [relative]);
  const elsewhere = await upload(otherTreeId, 4, [foreign]);
  const document = await uploadDocument(owner, treeId, new File(["%PDF-1.4\n%%EOF"], "acta.pdf", { type: "application/pdf" }),
    { title: "Acta", description: "", documentType: "birth", historicalDate: "", personIds: [target] });
  assert.ok(document.ok, document.ok ? "" : document.message);
  const documentKey = (await getAuthorizedMedia(owner, treeId, document.id))!.storage_key;

  for (const user of [viewer, outsider]) assert.equal((await deletePerson(user, { treeId, personId: target })).ok, false);
  assert.equal((await deletePerson(owner, { treeId, personId: foreign })).ok, false);
  assert.equal((await deletePerson(owner, { treeId: otherTreeId, personId: target })).ok, false);
  assert.equal(await count("media", "tree_id = any($1::uuid[])", [[treeId, otherTreeId]]), 5, "A refused deletion touches no file.");

  assert.equal((await deletePerson(editor, { treeId, personId: target })).ok, true);
  assert.equal(await count("person", "id = $1", [target]), 0);
  for (const table of ["parent_child", "partnership", "person_event"] as const) assert.equal(await count(table, "tree_id = $1", [treeId]), 0, table);
  const left = (await pool.query("select id from media where tree_id = any($1::uuid[])", [[treeId, otherTreeId]])).rows.map((row) => row.id);
  assert.deepEqual(left.sort(), [shared.id, unrelated.id, elsewhere.id].sort());
  for (const key of [exclusive.key, documentKey]) await assert.rejects(mediaStorage.get(key), { code: "ENOENT" });
  for (const { key } of [shared, unrelated, elsewhere]) assert.ok((await mediaStorage.get(key)).length);
  assert.deepEqual((await getPersonPhotos(treeId, relative)).find(({ id }) => id === shared.id)?.people.map(({ id }) => id), [relative]);
  assert.equal((await deletePerson(editor, { treeId, personId: target })).ok, false, "Already gone.");
}));

test("only the owner deletes a tree, with its files and nothing else", { timeout: 60_000 }, () => withTrees(async ({ owner, editor, viewer, outsider, treeId, otherTreeId, add }) => {
  const { deleteTree } = await import("../../src/lib/tree-mutations");
  const { uploadPhoto, getAuthorizedMedia } = await import("../../src/lib/person-media");
  const { mediaStorage } = await import("../../src/lib/media-storage");
  const keys: string[] = [];
  for (const [tree, seed] of [[treeId, 1], [treeId, 2], [otherTreeId, 1]] as const) {
    const result = await uploadPhoto(owner, tree, photo(seed), "", [await add(tree, "Familiar")]);
    assert.ok(result.ok);
    keys.push((await getAuthorizedMedia(owner, tree, result.id))!.storage_key);
  }
  for (const user of [editor, viewer, outsider]) assert.equal((await deleteTree(user, { treeId })).ok, false);
  assert.equal(await count("person", "tree_id = $1", [treeId]), 2);
  for (const key of keys) assert.ok((await mediaStorage.get(key)).length);

  assert.equal((await deleteTree(owner, { treeId })).ok, true);
  assert.equal(await count("family_tree", "id = $1", [treeId]), 0);
  assert.equal(await count("person", "tree_id = $1", [treeId]), 0);
  assert.equal(await count("media", "tree_id = $1", [treeId]), 0);
  for (const key of keys.slice(0, 2)) await assert.rejects(mediaStorage.get(key), { code: "ENOENT" });
  assert.ok((await mediaStorage.get(keys[2])).length);
  assert.equal(await count("person", "tree_id = $1", [otherTreeId]), 1);
  assert.equal((await deleteTree(owner, { treeId })).ok, false);
}));

test("portraits and years belong to the right person in lists, relations and the graph", { timeout: 60_000 }, () => withTrees(async ({ owner, viewer, outsider, treeId, otherTreeId, add }) => {
  const { getAccessiblePeople, getAccessiblePerson, getFamilyRelations } = await import("../../src/lib/trees");
  const { getAccessibleTreeGraph } = await import("../../src/lib/tree-graph-data");
  const { setProfilePhoto, uploadDocument, uploadPhoto } = await import("../../src/lib/person-media");
  const [mother, father, child, plain] = [await add(treeId, "Madre"), await add(treeId, "Padre"), await add(treeId, "Hija"), await add(treeId, "Sin datos")];
  const foreign = await add(otherTreeId, "Ajena");
  const [personA, personB] = [mother, father].sort();
  await pool.query("insert into partnership (tree_id, person_a_id, person_b_id, kind) values ($1, $2, $3, 'marriage')", [treeId, personA, personB]);
  for (const parent of [mother, father]) await pool.query("insert into parent_child (tree_id, parent_id, child_id, relation_type) values ($1, $2, $3, 'biological')", [treeId, parent, child]);
  const event = (tree: string, id: string, type: string, year: number | null) => pool.query("insert into person_event (tree_id, person_id, type, title, year, qualifier) values ($1, $2, $3::person_event_type, 'x', $4::int, case when $4::int is null then null else 'exact'::date_qualifier end)", [tree, id, type, year]);
  await event(treeId, mother, "birth", 1932); await event(treeId, mother, "death", 2004); await event(treeId, mother, "marriage", 1955);
  await event(treeId, father, "birth", 1930); await event(treeId, father, "death", null);
  await event(treeId, child, "birth", 1961);
  await event(treeId, plain, "move", 1980);
  await event(otherTreeId, foreign, "birth", 1700);
  const upload = async (seed: number, people: string[]) => {
    const result = await uploadPhoto(owner, treeId, photo(seed), "", people);
    assert.ok(result.ok);
    return result.id;
  };
  const group = await upload(1, [mother, father, child]);
  const portrait = await upload(2, [mother]);
  assert.equal((await setProfilePhoto(owner, treeId, portrait, mother)).ok, true);
  await upload(3, [father]); // Newer and not chosen: the oldest photo stays.
  assert.ok((await uploadDocument(owner, treeId, new File(["%PDF-1.4\n%%EOF"], "acta.pdf", { type: "application/pdf" }), { title: "Acta", description: "", documentType: "record", historicalDate: "", personIds: [plain] })).ok);

  const expected = new Map([
    [mother, [portrait, 1932, 2004]], [father, [group, 1930, null]], [child, [group, 1961, null]], [plain, [null, null, null]],
  ]);
  const check = (rows: { id: string; profileMediaId: string | null; birthYear: number | null; deathYear: number | null }[], ids: string[]) => {
    assert.deepEqual(rows.map(({ id }) => id).sort(), [...ids].sort());
    for (const row of rows) assert.deepEqual([row.profileMediaId, row.birthYear, row.deathYear], expected.get(row.id));
  };
  const everyone = [...expected.keys()];
  check(await getAccessiblePeople(viewer, treeId), everyone);
  check((await getAccessibleTreeGraph(viewer, treeId))!.people, everyone);
  for (const id of everyone) check([(await getAccessiblePerson(viewer, treeId, id))!], [id]);
  const ofChild = await getFamilyRelations(treeId, child), ofMother = await getFamilyRelations(treeId, mother), ofFather = await getFamilyRelations(treeId, father);
  check(ofChild.parents, [mother, father]);
  check(ofMother.children, [child]);
  check(ofMother.partners, [father]);
  check(ofFather.partners, [mother]);
  assert.deepEqual(await getAccessiblePeople(outsider, treeId), []);
  assert.equal(await getAccessiblePerson(owner, treeId, foreign), null);
}));

test("writing a biography leaves an over-long imported name alone", { timeout: 60_000 }, () => withTrees(async ({ editor, viewer, outsider, treeId, otherTreeId, add }) => {
  const { updateBiography } = await import("../../src/lib/tree-mutations");
  const name = "N".repeat(130), id = await add(treeId, name), foreign = await add(otherTreeId, "Ajena");
  for (const user of [viewer, outsider]) assert.equal((await updateBiography(user, { treeId, personId: id, biography: "No" })).ok, false);
  assert.equal((await updateBiography(editor, { treeId, personId: foreign, biography: "No" })).ok, false);
  assert.deepEqual(await updateBiography(editor, { treeId, personId: id, biography: "Vivió junto al mar." }), { ok: true });
  assert.deepEqual((await pool.query("select display_name, biography from person where id = $1", [id])).rows[0], { display_name: name, biography: "Vivió junto al mar." });
}));
