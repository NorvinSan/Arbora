import { MAX_GEDCOM_BYTES } from "./gedcom-import";

export type GedcomTreeName = { value: string; source: "manual" | "suggested" };

export function nameAfterGedcomFileChange(current: GedcomTreeName, filename: string | null): GedcomTreeName {
  if (current.source === "manual" && current.value.trim()) return current;
  return { value: (filename ?? "").replace(/\.ged$/i, "").trim().slice(0, 200), source: "suggested" };
}

type FileInfo = { name: string; size: number };

export function gedcomFileProblem(file: FileInfo) {
  if (!file.name.toLowerCase().endsWith(".ged")) return "Selecciona un archivo con extensión .ged.";
  if (file.size === 0 || file.size > MAX_GEDCOM_BYTES) return "El archivo debe tener entre 1 byte y 5 MB.";
  return "";
}

// Server/transport feedback is intentionally not a condition for reviewing.
export function canReviewGedcom(name: string, file: FileInfo | null, busy: boolean) {
  return !busy && !!file && !gedcomFileProblem(file) && name.trim().length > 0 && name.trim().length <= 200;
}
