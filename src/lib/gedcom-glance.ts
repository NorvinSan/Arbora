export type GedcomGlance = { version: string; names: string[] };

/** What a person needs to recognise their file: its GEDCOM version and a few names. The server does the real parsing. */
export function glanceAtGedcom(content: string): GedcomGlance {
  const lines = content.replaceAll("\0", "").replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  let version = "", section = "", inGedc = false, named = false;
  const names: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("0 ")) { section = line.endsWith(" INDI") ? "INDI" : line.slice(2); named = false; }
    else if (section === "HEAD" && line.startsWith("1 ")) inGedc = line === "1 GEDC";
    else if (section === "HEAD" && inGedc && line.startsWith("2 VERS ")) version = line.slice(7).trim();
    else if (section === "INDI" && !named && line.startsWith("1 NAME ")) {
      const name = line.slice(7).replaceAll("/", " ").replace(/\s+/g, " ").trim();
      if (name) { names.push(name); named = true; }
      if (names.length === 4) break;
    }
  }
  return { version, names };
}
