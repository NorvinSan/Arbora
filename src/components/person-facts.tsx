import type { ReactNode } from "react";
import { formatLongDate } from "@/lib/historical-date";
import { lifeStatusLabels, whereaboutsLabels, type LifeStatus, type WhereaboutsStatus } from "@/lib/labels";

export type PartialDate = { year: number | null; month: number | null; day: number | null; qualifier: string | null };
type VitalEvent = PartialDate & { place: string | null };

/** "el 12 de abril de 1992", "en 1961", "hacia 1987": ready to follow a verb. */
export function dateInProse({ year, month, day, qualifier }: PartialDate) {
  const text = formatLongDate(year, month, day, qualifier);
  return qualifier && qualifier !== "exact" ? text : `${day ? "el" : "en"} ${text}`;
}

/** "72 años", or "unos 72 años" when the dates are not precise enough to be sure. */
export function ageBetween(from: PartialDate, to: PartialDate) {
  const uncertain = (date: PartialDate) => date.qualifier === "before" || date.qualifier === "after";
  if (from.year === null || to.year === null || uncertain(from) || uncertain(to)) return "";
  const precise = [from, to].every((date) => date.month && date.day && date.qualifier === "exact");
  const birthdayPending = precise && (to.month! < from.month! || (to.month === from.month && to.day! < from.day!));
  const years = to.year - from.year - (birthdayPending ? 1 : 0);
  if (years < 0 || years > 115) return "";
  if (years === 0) return precise ? "menos de un año" : "";
  return `${precise ? "" : "unos "}${years} ${years === 1 ? "año" : "años"}`;
}

function Fact({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return <div><dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 [overflow-wrap:anywhere]">{children}{note && <span className="block text-sm text-muted-foreground">{note}</span>}</dd></div>;
}

export function PersonFacts({ person, birth, death }: {
  person: { displayName: string; givenName: string | null; familyName: string | null; lifeStatus: LifeStatus; whereaboutsStatus: WhereaboutsStatus };
  birth?: VitalEvent; death?: VitalEvent;
}) {
  const now = new Date();
  const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), qualifier: "exact" };
  const fullName = [person.givenName, person.familyName].filter(Boolean).join(" ");
  const age = birth && person.lifeStatus === "living" && !death ? ageBetween(birth, today) : "";
  const ageAtDeath = birth && death ? ageBetween(birth, death) : "";
  const known = (date?: VitalEvent) => date && (date.year !== null || date.place);
  const sentence = (text: string) => text.charAt(0).toLocaleUpperCase("es") + text.slice(1);
  const when = (date: VitalEvent) => date.year === null ? date.place : sentence(formatLongDate(date.year, date.month, date.day, date.qualifier));
  const where = (date: VitalEvent) => date.year === null ? null : date.place;
  if (!known(birth) && !known(death) && person.lifeStatus === "unknown" && person.whereaboutsStatus !== "missing" && (!fullName || fullName === person.displayName)) return null;
  return <section aria-labelledby="datos-titulo" className="border-t pt-6">
    <h2 id="datos-titulo" className="font-heading text-xl font-medium tracking-tight">Datos</h2>
    <dl className="mt-4 grid gap-4 max-lg:grid-cols-2">
      {fullName && fullName !== person.displayName && <Fact label="Nombre completo">{fullName}</Fact>}
      {known(birth) && <Fact label="Nacimiento" note={where(birth!)}>{when(birth!)}</Fact>}
      {known(death) && <Fact label="Fallecimiento" note={<>{where(death!)}{where(death!) && ageAtDeath && " · "}{ageAtDeath && `con ${ageAtDeath}`}</>}>{when(death!)}</Fact>}
      {!known(death) && person.lifeStatus !== "unknown" && <Fact label="Estado" note={age && `Tiene ${age}`}>{lifeStatusLabels[person.lifeStatus]}</Fact>}
      {person.whereaboutsStatus === "missing" && <Fact label="Paradero">{whereaboutsLabels.missing}</Fact>}
    </dl>
  </section>;
}
