import "server-only";

import { and, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { otherNames, portraitAndYears } from "@/lib/person-fields";
import { familyTree, parentChild, partnership, person, treeCollaborator } from "@/db/app-schema";

export type TreeFace = { name: string; mediaId: string | null };

// Up to six people per tree for its cover, those with a photo first.
const coverFaces = sql<TreeFace[]>`(
  select coalesce(json_agg(json_build_object('name', face.display_name, 'mediaId', face.media_id)), '[]'::json) from (
    select p.display_name, photo.media_id from person p
    left join (
      select distinct on (pm.person_id) pm.person_id, pm.media_id from person_media pm
      inner join media m on m.id = pm.media_id and m.tree_id = pm.tree_id
      where pm.tree_id = family_tree.id and m.kind = 'photo'
      order by pm.person_id, pm.is_profile desc, m.created_at, m.id
    ) photo on photo.person_id = p.id
    where p.tree_id = family_tree.id
    order by photo.media_id is null, p.created_at, p.id limit 6
  ) face
)`;

// Authorization is part of the database query, not just the navigation UI.
export async function getAccessibleTrees(userId: string) {
  return db.select({
    id: familyTree.id,
    name: familyTree.name,
    description: familyTree.description,
    ownerId: familyTree.ownerId,
    collaboratorRole: treeCollaborator.role,
    personCount: sql<number>`(select count(*)::int from person p where p.tree_id = family_tree.id)`,
    faces: coverFaces,
  }).from(familyTree)
    .leftJoin(treeCollaborator, and(eq(treeCollaborator.treeId, familyTree.id), eq(treeCollaborator.userId, userId)))
    .where(or(eq(familyTree.ownerId, userId), eq(treeCollaborator.userId, userId)))
    .orderBy(desc(familyTree.createdAt));
}

export async function getAccessibleTree(userId: string, treeId: string) {
  const [tree] = await db.select({
    id: familyTree.id,
    name: familyTree.name,
    description: familyTree.description,
    ownerId: familyTree.ownerId,
    collaboratorRole: treeCollaborator.role,
  })
    .from(familyTree)
    .leftJoin(treeCollaborator, and(eq(treeCollaborator.treeId, familyTree.id), eq(treeCollaborator.userId, userId)))
    .where(and(
      eq(familyTree.id, treeId),
      or(eq(familyTree.ownerId, userId), eq(treeCollaborator.userId, userId)),
    ))
    .limit(1);

  return tree ?? null;
}

export async function getAccessiblePeople(userId: string, treeId: string) {
  return db.select({
    id: person.id,
    displayName: person.displayName,
    otherNames,
    lifeStatus: person.lifeStatus,
    whereaboutsStatus: person.whereaboutsStatus,
    ...portraitAndYears,
  }).from(person)
    .innerJoin(familyTree, eq(person.treeId, familyTree.id))
    .leftJoin(treeCollaborator, and(eq(treeCollaborator.treeId, familyTree.id), eq(treeCollaborator.userId, userId)))
    .where(and(
      eq(person.treeId, treeId),
      or(eq(familyTree.ownerId, userId), eq(treeCollaborator.userId, userId)),
    ))
    .orderBy(person.displayName);
}

export async function getAccessiblePerson(userId: string, treeId: string, personId: string) {
  const [member] = await db.select({
    id: person.id,
    displayName: person.displayName,
    givenName: person.givenName,
    familyName: person.familyName,
    biography: person.biography,
    lifeStatus: person.lifeStatus,
    whereaboutsStatus: person.whereaboutsStatus,
    ...portraitAndYears,
  }).from(person)
    .innerJoin(familyTree, eq(person.treeId, familyTree.id))
    .leftJoin(treeCollaborator, and(eq(treeCollaborator.treeId, familyTree.id), eq(treeCollaborator.userId, userId)))
    .where(and(
      eq(person.treeId, treeId),
      eq(person.id, personId),
      or(eq(familyTree.ownerId, userId), eq(treeCollaborator.userId, userId)),
    )).limit(1);
  return member ?? null;
}

// Call after checking access to the tree and the profile person.
export async function getFamilyRelations(treeId: string, personId: string) {
  const [parents, children, partners] = await Promise.all([
    db.select({ id: person.id, displayName: person.displayName, ...portraitAndYears, relationType: parentChild.relationType })
      .from(parentChild)
      .innerJoin(person, and(eq(person.treeId, parentChild.treeId), eq(person.id, parentChild.parentId)))
      .where(and(eq(parentChild.treeId, treeId), eq(parentChild.childId, personId)))
      .orderBy(person.displayName),
    db.select({ id: person.id, displayName: person.displayName, ...portraitAndYears, relationType: parentChild.relationType })
      .from(parentChild)
      .innerJoin(person, and(eq(person.treeId, parentChild.treeId), eq(person.id, parentChild.childId)))
      .where(and(eq(parentChild.treeId, treeId), eq(parentChild.parentId, personId)))
      .orderBy(person.displayName),
    db.select({
      id: person.id, displayName: person.displayName, ...portraitAndYears, partnershipId: partnership.id,
      kind: partnership.kind, startYear: partnership.startYear, startMonth: partnership.startMonth,
      startDay: partnership.startDay, startQualifier: partnership.startQualifier,
      endYear: partnership.endYear, endMonth: partnership.endMonth,
      endDay: partnership.endDay, endQualifier: partnership.endQualifier,
    }).from(partnership)
      .innerJoin(person, and(eq(person.treeId, partnership.treeId), or(
        and(eq(partnership.personAId, personId), eq(person.id, partnership.personBId)),
        and(eq(partnership.personBId, personId), eq(person.id, partnership.personAId)),
      )))
      .where(and(eq(partnership.treeId, treeId), or(eq(partnership.personAId, personId), eq(partnership.personBId, personId))))
      .orderBy(desc(partnership.createdAt)),
  ]);
  return { parents, children, partners };
}
