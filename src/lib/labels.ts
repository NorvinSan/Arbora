// Every user-facing name for a stored enum lives here, so screens cannot drift apart.
export type LifeStatus = "living" | "deceased" | "unknown";
export type WhereaboutsStatus = "known" | "missing" | "unknown";
export type RelationType = "biological" | "adoptive" | "other";
export type PartnershipKind = "marriage" | "union" | "partnership";
type Years = { birthYear?: number | null; deathYear?: number | null };

export const lifeStatusLabels: Record<LifeStatus, string> = { living: "Vive", deceased: "Falleció", unknown: "No se sabe" };
export const whereaboutsLabels: Record<WhereaboutsStatus, string> = { known: "Conocido", missing: "Desaparecido/a", unknown: "No se sabe" };
export const relationTypeLabels: Record<RelationType, string> = { biological: "Biológico", adoptive: "Adoptivo", other: "No especificado" };
export const partnershipKindLabels: Record<PartnershipKind, string> = { marriage: "Matrimonio", union: "Unión", partnership: "Pareja" };

/** "1932 – 2004", "n. 1961", "f. 2004" or "" when no year is known. */
export function lifeYears({ birthYear, deathYear }: Years) {
  if (birthYear && deathYear) return `${birthYear} – ${deathYear}`;
  return birthYear ? `n. ${birthYear}` : deathYear ? `f. ${deathYear}` : "";
}

/** One short line for cards and lists: years when known, otherwise the life status. */
export function personSummary(person: Years & { lifeStatus: LifeStatus; whereaboutsStatus: WhereaboutsStatus }) {
  const base = lifeYears(person) || (person.lifeStatus === "living" ? "Vive" : person.lifeStatus === "deceased" ? "Falleció" : "Sin fechas");
  return person.whereaboutsStatus === "missing" ? `Paradero desconocido · ${base}` : base;
}
