import { ARBORA_SCHEMA, ARBORA_TAG } from "@/lib/gedcom";
import { isValidHistoricalDate, type DateQualifier } from "@/lib/historical-date";

export const MAX_GEDCOM_BYTES = 5 * 1024 * 1024;
export const MAX_GEDCOM_PEOPLE = 5000;
const MAX_RECORDS = 10000;
// A shared note is copied into everyone who cites it, so a small file could otherwise expand to gigabytes.
const MAX_SHARED_TEXT = 2 * MAX_GEDCOM_BYTES;
const VOID = "@VOID@"; // GEDCOM 7: "there was a pointer here, but its target is not in this file".
const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
type DateParts = { year: number | null; month: number | null; day: number | null; qualifier: DateQualifier | null };
const emptyDate = (): DateParts => ({ year: null, month: null, day: null, qualifier: null });
export type ImportedPerson = { id: string; displayName: string; givenName: string | null; familyName: string | null; preferredName: string | null; biography: string | null; lifeStatus: "living" | "deceased" | "unknown"; whereaboutsStatus: "known" | "missing" | "unknown"; events: ImportedEvent[] };
export type ImportedEvent = { type: "birth" | "death" | "marriage" | "move" | "education" | "work" | "disappearance" | "last_contact" | "found" | "other"; title: string; place: string | null; description: string | null } & DateParts;
export type ImportedParent = { parentId: string; childId: string; relationType: "biological" | "adoptive" | "other"; notes: string | null };
export type ImportedPartner = { personAId: string; personBId: string; kind: "marriage" | "union" | "partnership"; start: DateParts; end: DateParts; notes: string | null };
export type GedcomImport = { people: ImportedPerson[]; parents: ImportedParent[]; partners: ImportedPartner[]; warnings: string[]; errors: string[]; counts: { people: number; relations: number; events: number } };
type Node = { level: number; tag: string; value: string; id?: string; children: Node[] };
const child = (node: Node, tag: string) => node.children.find((entry) => entry.tag === tag);
const children = (node: Node, tag: string) => node.children.filter((entry) => entry.tag === tag);
const value = (node: Node, tag: string) => child(node, tag)?.value.trim() ?? "";
const pointers = (node: Node, tag: string) => children(node, tag).map((entry) => entry.value.trim()).filter((id) => id !== VOID);
const unescape = (text: string) => text.replace(/^@@/, "@");
function text(node: Node | undefined): string {
  if (!node) return "";
  let result = unescape(node.value);
  for (const line of node.children) {
    if (line.tag === "CONT") result += `\n${unescape(line.value)}`;
    if (line.tag === "CONC") result += unescape(line.value);
  }
  return result.trim();
}

type Annotations = { notes: string[]; marks: Map<string, string> };
const restorableTypes = ["marriage", "move", "education", "work", "disappearance", "last_contact", "found", "other"] as const;
const oneOf = <T extends string>(options: readonly T[], raw: string | undefined) => options.find((option) => option === raw);

// Files exported before the _ARBORA extension existed carry the same data only as text.
const legacyNotes: { tag: string; pattern: RegExp; keys: string[] }[] = [
  { tag: "INDI", pattern: /^Nombre mostrado en Arbora: ([^]+)$/, keys: ["display-name"] },
  { tag: "INDI", pattern: /^Nombre original en Arbora \(normalizado para GEDCOM\): ([^]*); ?([^;]*); ?([^;]*)$/, keys: ["display-name", "given-name", "family-name"] },
  { tag: "INDI", pattern: /^Nombre preferido en Arbora: ([^]+)$/, keys: ["preferred-name"] },
  { tag: "INDI", pattern: /^Paradero en Arbora: (known|missing)$/, keys: ["whereabouts"] },
  { tag: "INDI", pattern: /^Estado vital en Arbora: (vivo\/a) \(GEDCOM no dispone de un estado vital equivalente\)\.$/, keys: ["life-status"] },
  { tag: "EVEN", pattern: /^Tipo original en Arbora: ([a-z_]+)$/, keys: ["event-type"] },
];

/** Reads HEAD.GEDC.VERS leniently, so files in another version are named before any strict check fails on them. */
function headerVersion(content: string) {
  let inGedc = false;
  for (const line of content.slice(0, 65536).split(/\r\n?|\n/)) {
    const [level, tag, version] = line.trim().split(/\s+/, 3);
    if (level === "0" && tag !== "HEAD") return null;
    if (level === "1") inGedc = tag === "GEDC";
    if (level === "2" && inGedc && tag === "VERS") return version?.slice(0, 20) || null;
  }
  return null;
}
const isSupportedVersion = (version: string) => /^7\.0(\.\d+)?$/.test(version);
function assertSupportedVersion(content: string) {
  const version = headerVersion(content);
  if (version && !isSupportedVersion(version)) {
    throw new Error(`El archivo usa GEDCOM ${version} y Arbora solo importa GEDCOM 7.0. Vuelve a exportarlo como GEDCOM 7.0 desde el programa de origen.`);
  }
}

function parseDate(raw: string, warnings: string[], context: string): DateParts {
  if (!raw) return emptyDate();
  const match = /^(?:(ABT|BEF|AFT) )?(?:(\d{1,2}) )?(?:(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) )?(\d{1,4})$/.exec(raw);
  if (!match) { warnings.push(`${context}: fecha no compatible (${raw.slice(0, 80)}); se omite.`); return emptyDate(); }
  const year = Number(match[4]);
  const month = match[3] ? months.indexOf(match[3]) + 1 : null;
  const day = match[2] ? Number(match[2]) : null;
  if ((day !== null && month === null) || !isValidHistoricalDate([String(year).padStart(4, "0"), month && String(month).padStart(2, "0"), day && String(day).padStart(2, "0")].filter(Boolean).join("-"))) {
    throw new Error(`${context}: fecha inválida (${raw}).`);
  }
  return { year, month, day, qualifier: ({ ABT: "approximate", BEF: "before", AFT: "after" } as const)[match[1] as "ABT" | "BEF" | "AFT"] ?? "exact" };
}

function eventDate(node: Node, warnings: string[], context: string) { return parseDate(value(node, "DATE"), warnings, context); }
function dateOrder(first: DateParts, last: DateParts) {
  return first.year !== null && last.year !== null &&
    (first.year > last.year || (first.year === last.year &&
      ((first.month ?? 1) > (last.month ?? 12) ||
        ((first.month ?? 1) === (last.month ?? 12) && (first.day ?? 1) > (last.day ?? 31)))));
}

export function parseGedcom(content: string): GedcomImport {
  const warnings: string[] = [], errors: string[] = [];
  const result: GedcomImport = { people: [], parents: [], partners: [], warnings, errors, counts: { people: 0, relations: 0, events: 0 } };
  assertSupportedVersion(content);
  const lines = content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const roots: Node[] = [], stack: Node[] = [], extensions = new Set<string>();
  if (lines.length > 200000) throw new Error("El archivo supera el límite de líneas.");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line && i === lines.length - 1) continue;
    const match = /^(\d{1,2}) (?:(@[^@\s]+@) )?([A-Z][A-Z0-9_]*|_[A-Z0-9_]+)(?: ([^]*))?$/.exec(line);
    if (!match || Number(match[1]) > 20) throw new Error(`Formato GEDCOM inválido en la línea ${i + 1}.`);
    const level = Number(match[1]);
    if (level > stack.length || (level === 0 && match[2] && !/^(INDI|FAM|SOUR|NOTE|SNOTE|OBJE|REPO|SUBM|_.+)$/.test(match[3]))) throw new Error(`Estructura GEDCOM inválida en la línea ${i + 1}.`);
    const node: Node = { level, id: match[2], tag: match[3], value: match[4] ?? "", children: [] };
    if (node.tag.startsWith("_") && node.tag !== ARBORA_TAG) extensions.add(node.tag);
    if (level === 0) {
      if (roots.length >= MAX_RECORDS) throw new Error("El archivo supera el límite de registros (10 000).");
      roots.push(node);
    } else stack[level - 1].children.push(node);
    stack.length = level; stack.push(node);
  }
  if (roots[0]?.tag !== "HEAD" || roots.at(-1)?.tag !== "TRLR" || roots.filter((r) => r.tag === "HEAD" || r.tag === "TRLR").length !== 2 ||
    !isSupportedVersion(value(child(roots[0], "GEDC") ?? roots[0], "VERS"))) throw new Error("Se requiere un archivo GEDCOM 7.0 con cabecera y cierre válidos.");
  const individuals = roots.filter((r) => r.tag === "INDI"), families = roots.filter((r) => r.tag === "FAM");
  if (individuals.length > MAX_GEDCOM_PEOPLE) throw new Error("El archivo supera el límite de 5 000 personas.");
  if (!individuals.length) errors.push("El archivo no contiene personas para importar.");
  const ids = new Set<string>();
  for (const record of roots.filter((r) => r.id)) {
    if (ids.has(record.id!)) errors.push(`Identificador GEDCOM duplicado: ${record.id}.`);
    ids.add(record.id!);
  }
  const peopleIds = new Set(individuals.map((r) => r.id));
  const familyIds = new Set(families.map((r) => r.id));
  for (const record of [...individuals, ...families]) if (!record.id) errors.push(`Registro ${record.tag} sin identificador.`);
  if (individuals.some((record) => !record.id) || families.some((record) => !record.id)) return result;

  const isArbora = value(roots[0], "SOUR") === "Arbora";
  const isAnnotated = children(child(roots[0], "SCHMA") ?? roots[0], "TAG").some((entry) => entry.value.trim() === ARBORA_SCHEMA);
  const sharedNotes = new Map(roots.filter((r) => r.tag === "SNOTE" && r.id).map((r) => [r.id!, text(r)]));
  const missingNotes = new Set<string>();
  let sharedText = 0;
  /** Separates what people wrote (NOTE and SNOTE, in order) from what Arbora recorded about the structure. */
  function annotations(node: Node): Annotations {
    const notes: string[] = [], marks = new Map<string, string>();
    const mark = (entry: Node) => {
      const [, key, content] = /^(\S+)(?: ([^]*))?$/.exec(text(entry)) ?? [];
      if (key) marks.set(key, content ?? "");
    };
    for (const entry of node.children) {
      if (entry.tag === ARBORA_TAG) mark(entry);
      if (entry.tag === "SNOTE") {
        const id = entry.value.trim(), shared = sharedNotes.get(id);
        if (shared === undefined) { if (id !== VOID) missingNotes.add(id); continue; }
        sharedText += shared.length;
        if (sharedText > MAX_SHARED_TEXT) throw new Error("Las notas compartidas del archivo se repiten demasiadas veces para importarlas.");
        if (shared) notes.push(shared);
      }
      if (entry.tag !== "NOTE") continue;
      const generated = child(entry, ARBORA_TAG);
      if (generated) { mark(generated); continue; }
      const note = text(entry);
      const legacy = isAnnotated ? undefined : legacyNotes.find(({ tag, pattern }) => tag === node.tag && pattern.test(note));
      if (legacy) legacy.pattern.exec(note)!.slice(1).forEach((content, index) => marks.set(legacy.keys[index], content === "vivo/a" ? "living" : content));
      else if (note) notes.push(note);
    }
    return { notes, marks };
  }
  const joined = (notes: string[]) => notes.join("\n\n") || null;

  const eventTitles: Record<string, string> = {
    BIRT: "Nacimiento", DEAT: "Fallecimiento", MARR: "Matrimonio", RESI: "Residencia", EDUC: "Educación", OCCU: "Trabajo",
    BAPM: "Bautismo", CHR: "Bautizo", BURI: "Sepultura", CREM: "Cremación", CENS: "Censo",
    GRAD: "Graduación", RETI: "Jubilación", IMMI: "Inmigración", EMIG: "Emigración", NATU: "Naturalización",
    EVEN: "Acontecimiento",
  };
  const unsupported = new Set<string>();
  for (const record of [...individuals, ...families]) for (const tag of record.children) {
    if (!(record.tag === "INDI" ? ["NAME", "NOTE", "SNOTE", "FAMC", "FAMS", "UID", ...Object.keys(eventTitles)] : ["HUSB", "WIFE", "CHIL", "MARR", "EVEN", "DIV", "NOTE", "SNOTE"]).includes(tag.tag) && !tag.tag.startsWith("_")) unsupported.add(tag.tag);
  }
  if (unsupported.size) warnings.push(`Datos no compatibles omitidos: ${[...unsupported].sort().join(", ")}.`);
  if (extensions.size) {
    const names = [...extensions].sort();
    warnings.push(`Extensiones de otros programas omitidas: ${names.slice(0, 10).join(", ")}${names.length > 10 ? ` y ${names.length - 10} más` : ""}.`);
  }
  // Family id -> child id -> how that child declares the family.
  const famc = new Map<string, Map<string, { type: ImportedParent["relationType"]; notes: string[] }>>();
  for (const record of individuals) {
    for (const link of children(record, "FAMC")) {
      const familyId = link.value.trim();
      if (familyId === VOID) continue;
      if (!familyIds.has(familyId)) errors.push(`${record.id}: familia inexistente ${familyId}.`);
      const pedi = value(link, "PEDI").toUpperCase();
      if (pedi && !["BIRTH", "ADOPTED", "OTHER"].includes(pedi)) warnings.push(`${record.id}: parentesco ${pedi} no compatible; se registra como otro.`);
      const type = pedi === "ADOPTED" ? "adoptive" : pedi && pedi !== "BIRTH" ? "other" : "biological";
      const declared = famc.get(familyId) ?? new Map();
      declared.set(record.id!, { type, notes: annotations(link).notes }); famc.set(familyId, declared);
    }
    for (const id of pointers(record, "FAMS")) if (!familyIds.has(id)) errors.push(`${record.id}: familia inexistente ${id}.`);
    const name = child(record, "NAME");
    const raw = text(name);
    const { notes, marks } = annotations(record);
    // Arbora writes NAME without parts when only the display name is known: do not promote it to a given name.
    const displayOnly = isArbora && !!name && !child(name, "GIVN") && !child(name, "SURN");
    const surname = marks.get("family-name") ?? (text(child(name ?? record, "SURN")) || (raw.match(/\/([^/]*)\//)?.[1] ?? "").trim());
    const given = marks.get("given-name") ?? (displayOnly ? "" : text(child(name ?? record, "GIVN")) || raw.replace(/\/[^/]*\//g, " ").replace(/\s+/g, " ").trim());
    const displayName = marks.get("display-name")?.trim() || [given, surname].filter(Boolean).join(" ").trim() || raw.replaceAll("/", "").trim();
    if (!displayName) { warnings.push(`${record.id}: nombre ausente; se utilizará el identificador GEDCOM.`); }
    const person: ImportedPerson = {
      id: record.id!, displayName: displayName || record.id!, givenName: given || null, familyName: surname || null,
      preferredName: marks.get("preferred-name") || null, biography: joined(notes),
      lifeStatus: oneOf(["living"], marks.get("life-status")) ?? "unknown",
      whereaboutsStatus: oneOf(["known", "missing"], marks.get("whereabouts")) ?? "unknown", events: [],
    };
    const vital = new Set<string>();
    const eventTypes: Partial<Record<string, ImportedEvent["type"]>> = { BIRT: "birth", DEAT: "death", MARR: "marriage", RESI: "move", EDUC: "education", OCCU: "work" };
    for (const item of record.children.filter((node) => node.tag in eventTitles)) {
      const { notes: description, marks: eventMarks } = annotations(item);
      // A date or place added later by another program turns the bare status into a real event.
      if (item.tag === "DEAT" && eventMarks.get("life-status") === "deceased" && !child(item, "DATE") && !child(item, "PLAC")) { person.lifeStatus = "deceased"; continue; }
      const original = item.tag === "EVEN" ? oneOf(restorableTypes, eventMarks.get("event-type")) : undefined;
      const type = original ?? eventTypes[item.tag] ?? "other";
      if (type === "birth" || type === "death") {
        if (vital.has(type)) { errors.push(`${record.id}: múltiples acontecimientos de ${type === "birth" ? "nacimiento" : "fallecimiento"}.`); continue; }
        vital.add(type);
      }
      // Arbora keeps the title in the EVEN payload; elsewhere TYPE is the better description.
      const title = (original && text(item)) || text(child(item, "TYPE")) || (item.tag === "EVEN" ? text(item) : "") || eventTitles[item.tag];
      person.events.push({ type, title, ...eventDate(item, warnings, `${record.id} ${item.tag}`), place: text(child(item, "PLAC")) || null, description: joined(description) });
      if (type === "death") person.lifeStatus = "deceased";
    }
    const birth = person.events.find((event) => event.type === "birth"), death = person.events.find((event) => event.type === "death");
    if (birth && death && dateOrder(birth, death)) errors.push(`${record.id}: fallecimiento anterior al nacimiento.`);
    result.people.push(person);
  }
  const displayNames = new Map(result.people.map((person) => [person.id, person.displayName]));
  const links = new Set<string>(), couples = new Set<string>();
  for (const family of families) {
    const husbands = pointers(family, "HUSB"), wives = pointers(family, "WIFE");
    if (husbands.length > 1 || wives.length > 1) errors.push(`${family.id}: múltiples personas en un mismo puesto de pareja.`);
    const adults = [husbands[0], wives[0]].filter(Boolean);
    if (new Set(adults).size !== adults.length) errors.push(`${family.id}: pareja formada por la misma persona.`);
    for (const id of adults) if (!peopleIds.has(id)) errors.push(`${family.id}: persona inexistente ${id}.`);
    const familyChildren = pointers(family, "CHIL"), childIds = new Set(familyChildren);
    if (childIds.size !== familyChildren.length) warnings.push(`${family.id}: hijo/a duplicado/a omitido/a.`);
    const declared = famc.get(family.id!);
    for (const id of declared?.keys() ?? []) if (!childIds.has(id)) {
      warnings.push(`${family.id}: FAMC sin CHIL para ${id}; se recupera el parentesco.`);
      childIds.add(id);
    }
    for (const id of childIds) {
      if (!peopleIds.has(id)) { errors.push(`${family.id}: hijo/a inexistente ${id}.`); continue; }
      const link = declared?.get(id);
      if (!link) warnings.push(`${family.id}: parentesco de ${id} sin PEDI; se supone biológico.`);
      for (const adult of adults.filter((personId) => peopleIds.has(personId))) {
        if (adult === id) { errors.push(`${family.id}: una persona no puede ser su propio progenitor.`); continue; }
        const key = `${adult}:${id}`;
        if (links.has(key)) { warnings.push(`${family.id}: parentesco duplicado ${key} omitido.`); continue; }
        links.add(key);
        const prefix = `Parentesco con ${displayNames.get(adult)}: `;
        const note = link ? link.notes.findIndex((entry) => entry.startsWith(prefix)) : -1;
        result.parents.push({ parentId: adult, childId: id, relationType: link?.type ?? "biological", notes: note < 0 ? null : link!.notes.splice(note, 1)[0].slice(prefix.length) });
      }
    }
    const startEvent = child(family, "MARR") ?? children(family, "EVEN").find((node) => /^(Unión|Relación de pareja)$/i.test(value(node, "TYPE") || node.value));
    const endEvent = children(family, "EVEN").find((node) => /^Fin de relación/i.test(value(node, "TYPE") || node.value));
    if (child(family, "DIV")) warnings.push(`${family.id}: divorcio no importado como motivo de fin de relación.`);
    const { notes, marks } = annotations(family);
    // Arbora always writes an event for a couple, so without one its families are only co-parents.
    if (!startEvent && (isArbora || marks.has("coparents"))) continue;
    if (adults.length === 2 && adults[0] !== adults[1]) {
      const kind = !startEvent ? "partnership" : startEvent.tag === "MARR" ? "marriage" : /^Unión$/i.test(value(startEvent, "TYPE") || startEvent.value) ? "union" : "partnership";
      const start = startEvent ? eventDate(startEvent, warnings, `${family.id} pareja`) : emptyDate(), end = endEvent ? eventDate(endEvent, warnings, `${family.id} fin`) : emptyDate();
      if (dateOrder(start, end)) errors.push(`${family.id}: fin de pareja anterior al inicio.`);
      const [personAId, personBId] = adults.sort();
      const key = `${personAId}:${personBId}:${kind}:${start.year}:${start.month}:${start.day}`;
      if (couples.has(key)) warnings.push(`${family.id}: pareja duplicada omitida.`);
      else { couples.add(key); result.partners.push({ personAId, personBId, kind, start, end, notes: joined([...(startEvent ? annotations(startEvent).notes : []), ...notes]) }); }
    } else if (startEvent) warnings.push(`${family.id}: pareja incompleta; no se importa la relación de pareja.`);
  }
  if (missingNotes.size) warnings.push(`Notas compartidas inexistentes omitidas: ${missingNotes.size}.`);
  const descendants = new Map<string, string[]>();
  for (const link of result.parents) {
    const own = descendants.get(link.parentId);
    if (own) own.push(link.childId); else descendants.set(link.parentId, [link.childId]);
  }
  const visited = new Set<string>(), active = new Set<string>();
  function visit(id: string): boolean {
    if (active.has(id)) return true;
    if (visited.has(id)) return false;
    active.add(id);
    for (const descendant of descendants.get(id) ?? []) if (visit(descendant)) return true;
    active.delete(id); visited.add(id); return false;
  }
  if (result.people.some((person) => visit(person.id))) errors.push("El archivo contiene un ciclo genealógico.");
  result.counts = { people: result.people.length, relations: result.parents.length + result.partners.length, events: result.people.reduce((sum, person) => sum + person.events.length, 0) };
  return result;
}

export async function readGedcomFile(file: File) {
  if (!file.name.toLowerCase().endsWith(".ged")) throw new Error("Selecciona un archivo con extensión .ged.");
  if (file.size === 0 || file.size > MAX_GEDCOM_BYTES) throw new Error("El archivo debe tener entre 1 byte y 5 MB.");
  const bytes = await file.arrayBuffer();
  let content: string;
  try { content = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch {
    // Older versions are usually saved as ANSEL, ANSI or UTF-16; their header is still readable.
    const [first, second] = new Uint8Array(bytes);
    assertSupportedVersion(new TextDecoder(first === 0xff && second === 0xfe ? "utf-16le" : first === 0xfe && second === 0xff ? "utf-16be" : "latin1").decode(bytes));
    throw new Error("El archivo debe estar codificado en UTF-8 válido.");
  }
  if (content.includes("\0")) throw new Error("El archivo contiene caracteres no válidos.");
  return parseGedcom(content);
}
