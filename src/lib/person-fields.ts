import { sql } from "drizzle-orm";

// Names are written out: Drizzle drops the table prefix in single-table selects, and a bare
// "id" inside these subqueries would silently bind to the inner table.
const eventYear = (type: "birth" | "death") => sql<number | null>`(
  select e.year from person_event e
  where e.tree_id = person.tree_id and e.person_id = person.id and e.type = ${type} limit 1
)`;

/** Spread into any select over `person`: what every card, list and chip shows. */
export const portraitAndYears = {
  profileMediaId: sql<string | null>`(
    select pm.media_id from person_media pm
    inner join media m on m.id = pm.media_id and m.tree_id = pm.tree_id
    where pm.tree_id = person.tree_id and pm.person_id = person.id and m.kind = 'photo'
    order by pm.is_profile desc, m.created_at, m.id
    limit 1
  )`,
  birthYear: eventYear("birth"),
  deathYear: eventYear("death"),
};

/** For searching only; see searchableName. */
export const otherNames = sql<string | null>`nullif(concat_ws(' ', person.given_name, person.family_name, person.preferred_name), '')`;
