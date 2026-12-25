import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGedcom, type GedcomData } from "../src/lib/gedcom";
import { parseGedcom, readGedcomFile } from "../src/lib/gedcom-import";

const treeId = "tree", now = new Date();
type Person = GedcomData["people"][number];
type Event = GedcomData["events"][number];
type Couple = GedcomData["partners"][number];
const person = (id: string, displayName: string, extra: Partial<Person> = {}): Person => ({
  id, treeId, displayName, givenName: null, familyName: null, preferredName: null, biography: null,
  lifeStatus: "unknown", whereaboutsStatus: "unknown", createdAt: now, updatedAt: now, ...extra,
});
const event = (id: string, personId: string, type: Event["type"], title: string, extra: Partial<Event> = {}): Event => ({
  id, treeId, personId, type, title, description: null, place: null, year: null, month: null, day: null, qualifier: null, createdAt: now, updatedAt: now, ...extra,
});
const couple = (id: string, personAId: string, personBId: string, extra: Partial<Couple> = {}): Couple => ({
  id, treeId, personAId, personBId, kind: "marriage", startYear: null, startMonth: null, startDay: null, startQualifier: null,
  endYear: null, endMonth: null, endDay: null, endQualifier: null, notes: null, createdAt: now, ...extra,
});
const link = (parentId: string, childId: string, relationType: "biological" | "adoptive" | "other" = "biological", notes: string | null = null): GedcomData["parents"][number] =>
  ({ treeId, parentId, childId, relationType, notes, createdAt: now });
const data = (overrides: Partial<GedcomData>): GedcomData => ({ treeId, people: [], parents: [], partners: [], events: [], storyCount: 0, mediaCount: 0, ...overrides });

const header = "0 HEAD\n1 GEDC\n2 VERS 7.0\n";
const parse = (body: string) => parseGedcom(`${header}${body}0 TRLR\n`);

/** Compares every field that the app stores, using the original identifiers. */
function assertRoundTrip(original: GedcomData) {
  const content = generateGedcom(original);
  const result = parseGedcom(content);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  const ids = new Map([...content.matchAll(/^0 (@I\d+@) INDI\n1 UID (.+)$/gm)].map(([, xref, id]) => [xref, id]));
  const byId = <T extends { id: string }>(items: T[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));
  const eventFields = ({ type, title, description, place, year, month, day, qualifier }: Omit<Event, "id" | "treeId" | "personId" | "createdAt" | "updatedAt">) =>
    ({ type, title, description, place, year, month, day, qualifier });
  assert.deepEqual(
    byId(result.people.map(({ id, events, ...fields }) => ({ id: ids.get(id)!, ...fields, events: events.map(eventFields) }))),
    byId(original.people.map(({ id, displayName, givenName, familyName, preferredName, biography, lifeStatus, whereaboutsStatus }) => ({
      id, displayName, givenName, familyName, preferredName, biography, lifeStatus, whereaboutsStatus,
      events: original.events.filter((item) => item.personId === id).map(eventFields),
    }))),
  );
  const sorted = (items: object[]) => items.map((item) => JSON.stringify(item)).sort();
  assert.deepEqual(
    sorted(result.parents.map(({ parentId, childId, relationType, notes }) => ({ parentId: ids.get(parentId), childId: ids.get(childId), relationType, notes }))),
    sorted(original.parents.map(({ parentId, childId, relationType, notes }) => ({ parentId, childId, relationType, notes }))),
  );
  const parts = (year: number | null, month: number | null, day: number | null, qualifier: string | null) => ({ year, month, day, qualifier });
  assert.deepEqual(
    sorted(result.partners.map(({ personAId, personBId, kind, start, end, notes }) => ({ pair: [ids.get(personAId), ids.get(personBId)].sort(), kind, start: parts(start.year, start.month, start.day, start.qualifier), end: parts(end.year, end.month, end.day, end.qualifier), notes }))),
    sorted(original.partners.map((item) => ({ pair: [item.personAId, item.personBId].sort(), kind: item.kind,
      start: parts(item.startYear, item.startMonth, item.startDay, item.startQualifier), end: parts(item.endYear, item.endMonth, item.endDay, item.endQualifier), notes: item.notes }))),
  );
}

test("export and import preserve events, names, statuses, dates, notes and unusual text", () => {
  const everyType: Event["type"][] = ["birth", "death", "marriage", "move", "education", "work", "disappearance", "last_contact", "found", "other"];
  assertRoundTrip(data({
    people: [
      person("a", "Yaya 👵 Ana", { givenName: "Ana María", familyName: "Ñúñez/Pérez", preferredName: "Anita", lifeStatus: "deceased", whereaboutsStatus: "known",
        biography: "@Primera línea\n\n  Sangrada\n@arroba\nCon separador\u2028y párrafo\u2029final 𠮷 👩‍👩‍👧" }),
      person("b", "Solo nombre visible", { lifeStatus: "living", whereaboutsStatus: "missing" }),
      person("c", "Doble  espacio / barra", { lifeStatus: "deceased" }),
      person("d", "Luz", { givenName: "Luz", biography: "Paradero en Arbora: missing" }),
      person("e", "Apellido", { familyName: "Apellido" }),
      person("f", "Persona\u2028partida"),
    ],
    events: [
      ...everyType.map((type, index) => event(`t${index}`, "a", type, `Título propio de ${type}`, { description: `Descripción de ${type}\nsegunda línea`, place: "León, Nicaragua",
        year: type === "birth" ? 1901 : type === "death" ? 1980 : 1930 + index, month: index % 2 ? 2 : null, day: index % 4 === 1 ? 28 : null, qualifier: (["exact", "approximate", "before", "after"] as const)[index % 4] })),
      event("boda", "b", "marriage", "Boda en la playa"),
      event("nace", "b", "birth", "Nacimiento", { year: 850, qualifier: "approximate" }),
      event("nota", "b", "other", "Marcador como texto", { description: "Tipo original en Arbora: move" }),
    ],
    parents: [link("a", "d", "biological", "Según el acta\nde 1931"), link("b", "d"), link("a", "e", "adoptive"), link("c", "e", "other"), link("f", "b", "other", "Tutor")],
    partners: [
      couple("p1", "a", "b", { startYear: 1925, startMonth: 6, startQualifier: "after", endYear: 1940, endQualifier: "before", notes: "Boda civil\ny religiosa" }),
      couple("p2", "a", "c", { kind: "union", startYear: 1950, startMonth: 2, startDay: 3, startQualifier: "exact" }),
      couple("p3", "c", "d", { kind: "partnership" }),
      couple("p4", "a", "b", { kind: "partnership" }),
    ],
  }));
});

test("co-parents without a partnership do not come back as a couple", () => {
  const people = [person("a", "A"), person("b", "B"), person("c", "C"), person("x", "X")];
  const parents = [link("a", "x"), link("b", "x"), link("c", "x")];
  assertRoundTrip(data({ people, parents }));
  // The two parents exported together are not the ones who are a couple.
  assertRoundTrip(data({ people, parents, partners: [couple("p", "a", "c")] }));
});

test("a marked bare death becomes an event again when another program adds a date", () => {
  const content = generateGedcom(data({ people: [person("a", "A", { lifeStatus: "deceased" })] }));
  assert.equal(parseGedcom(content).counts.events, 0);
  const edited = parseGedcom(content.replace("1 DEAT Y\n", "1 DEAT\n2 DATE 1950\n"));
  assert.equal(edited.people[0].events[0].year, 1950);
  assert.equal(edited.people[0].lifeStatus, "deceased");
});

test("files exported before the extension existed recover the data kept in marker notes", () => {
  const result = parseGedcom(`\uFEFF0 HEAD
1 GEDC
2 VERS 7.0
1 SOUR Arbora
2 NAME Arbora
0 @I1@ INDI
1 UID a
1 NAME Ana /P Q/
2 GIVN Ana
2 SURN P Q
1 NOTE Nombre mostrado en Arbora: Yaya; Ana
1 NOTE Nombre original en Arbora (normalizado para GEDCOM): Yaya; Ana; Ana; P/Q
1 NOTE Nombre preferido en Arbora: Anita
1 NOTE Una vida larga
2 CONT en dos líneas
1 NOTE Paradero en Arbora: missing
1 NOTE Estado vital en Arbora: vivo/a (GEDCOM no dispone de un estado vital equivalente).
1 EVEN Se fue
2 TYPE Se fue
2 NOTE Tipo original en Arbora: move
2 DATE ABT 1990
2 PLAC León
2 NOTE Con dos maletas
1 EVEN Boda en la playa
2 TYPE Matrimonio (pareja no especificada)
2 NOTE Tipo original en Arbora: marriage
1 FAMS @F1@
0 @I2@ INDI
1 UID b
1 NAME Solo visible
1 FAMS @F1@
0 @I3@ INDI
1 UID c
1 NAME A B
1 NOTE Nombre original en Arbora (normalizado para GEDCOM): A/B; ; 
1 DEAT Y
1 FAMC @F1@
2 PEDI BIRTH
2 NOTE Parentesco con Yaya; Ana: según el acta
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I3@
0 TRLR
`);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  const [ana, visible, slash] = result.people;
  const { events, ...fields } = ana;
  assert.deepEqual(fields, { id: "@I1@", displayName: "Yaya; Ana", givenName: "Ana", familyName: "P/Q", preferredName: "Anita", biography: "Una vida larga\nen dos líneas", lifeStatus: "living", whereaboutsStatus: "missing" });
  assert.deepEqual(events.map(({ type, title, description, place, year }) => ({ type, title, description, place, year })), [
    { type: "move", title: "Se fue", description: "Con dos maletas", place: "León", year: 1990 },
    { type: "marriage", title: "Boda en la playa", description: null, place: null, year: null },
  ]);
  assert.deepEqual([visible.displayName, visible.givenName, visible.familyName], ["Solo visible", null, null]);
  assert.deepEqual([slash.displayName, slash.givenName, slash.biography, slash.lifeStatus], ["A/B", null, null, "deceased"]);
  assert.deepEqual(result.partners, []);
  assert.deepEqual(result.parents.map(({ notes }) => notes), ["según el acta", null]);
});

test("extensions are ignored with one warning and void pointers count as absent", () => {
  const result = parse(`0 @I1@ INDI
1 NAME Ana /Paz/
1 _UID abc
1 FAMC @VOID@
1 FAMS @F1@
1 SNOTE @VOID@
1 BIRT
2 DATE 1900
2 _PRIM Y
3 NOTE No es una nota de Ana
0 @I2@ INDI
1 NAME Luz
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @VOID@
1 CHIL @VOID@
1 CHIL @I2@
1 CHIL @VOID@
0 @X1@ _LOC Lugar
1 NAME León
0 _META
`);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, ["Extensiones de otros programas omitidas: _LOC, _META, _PRIM, _UID."]);
  assert.equal(result.people[0].biography, null);
  assert.equal(result.people[0].events[0].description, null);
  assert.deepEqual(result.parents.map(({ parentId, childId }) => [parentId, childId]), [["@I1@", "@I2@"]]);
  assert.deepEqual(result.partners, []);
  assert.throws(() => parse("0 @I1@ INDI\n1 _ vacía\n"), /Formato/);
});

test("every note is read and shared notes are resolved where they are cited", () => {
  const result = parse(`0 @I1@ INDI
1 NAME A
1 NOTE Uno
1 SNOTE @N1@
1 NOTE Dos
1 SNOTE @N9@
1 RESI
2 NOTE Primera
2 SNOTE @N1@
2 NOTE Segunda
0 @I2@ INDI
1 NAME B
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 MARR
2 NOTE Civil
2 NOTE Religiosa
1 SNOTE @N1@
0 @N1@ SNOTE Compartida
1 CONT en dos líneas
`);
  const shared = "Compartida\nen dos líneas";
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, ["Notas compartidas inexistentes omitidas: 1."]);
  assert.equal(result.people[0].biography, `Uno\n\n${shared}\n\nDos`);
  assert.equal(result.people[0].events[0].description, `Primera\n\n${shared}\n\nSegunda`);
  assert.equal(result.partners[0].notes, `Civil\n\nReligiosa\n\n${shared}`);
});

test("a shared note cannot expand a small file into gigabytes", () => {
  const citations = "1 SNOTE @N1@\n".repeat(20_000);
  assert.throws(() => parse(`0 @I1@ INDI\n1 NAME A\n${citations}0 @N1@ SNOTE ${"x".repeat(1_000_000)}\n`), /notas compartidas/);
});

test("older GEDCOM versions are named, whatever their encoding", async () => {
  const old = (version: string) => `0 HEAD\r\n1 SOUR Programa\r\n2 VERS 7.0\r\n1 GEDC\r\n2 VERS ${version}\r\n2 FORM LINEAGE-LINKED\r\n1 CHAR ANSEL\r\n0 @I1@ INDI\r\n1 NAME Jos\u00e9\r\n0 TRLR\r\n`;
  for (const version of ["5.5", "5.5.1"]) {
    const expected = new RegExp(`usa GEDCOM ${version.replaceAll(".", "\\.")} .*exportarlo como GEDCOM 7\\.0`);
    assert.throws(() => parseGedcom(old(version)), expected);
    await assert.rejects(readGedcomFile(new File([Buffer.from(old(version), "latin1")], "a.ged")), expected);
    await assert.rejects(readGedcomFile(new File([Buffer.from(`\uFEFF${old(version)}`, "utf16le")], "a.ged")), expected);
  }
  assert.throws(() => parseGedcom("0 HEAD\n1 SOUR X\n2 VERS 5.5\n0 TRLR\n"), /cabecera y cierre válidos/);
  await assert.rejects(readGedcomFile(new File([Buffer.from(old("7.0"), "latin1")], "a.ged")), /UTF-8/);
});

test("import time grows linearly with people, families and children", { timeout: 60_000 }, () => {
  const total = 5000;
  const records: string[] = [];
  for (let i = 1; i <= total; i++) records.push(`0 @I${i}@ INDI\n1 NAME P${i} /X/\n1 FAMC @F1@\n${i > 2 ? `1 FAMC @F${Math.floor((i - 1) / 2) + 1}@\n` : ""}`);
  records.push("0 @F1@ FAM\n", "1 CHIL @I1@\n".repeat(80_000));
  for (let f = 2; f <= total / 2; f++) records.push(`0 @F${f}@ FAM\n1 HUSB @I${2 * f - 3}@\n1 WIFE @I${2 * f - 2}@\n1 CHIL @I${2 * f - 1}@\n1 CHIL @I${2 * f}@\n`);
  const started = performance.now();
  const result = parse(records.join(""));
  const elapsed = performance.now() - started;
  assert.deepEqual(result.errors, []);
  assert.equal(result.people.length, total);
  assert.equal(result.partners.length, total / 2 - 1);
  assert.ok(elapsed < 3000, `La importación tardó ${Math.round(elapsed)} ms.`);
});
