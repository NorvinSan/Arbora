import assert from "node:assert/strict";
import { test } from "node:test";
import { lifeStatus, parentRelationType, partnershipKind, whereaboutsStatus } from "../src/db/app-schema";
import { lifeStatusLabels, lifeYears, partnershipKindLabels, personSummary, relationTypeLabels, whereaboutsLabels } from "../src/lib/labels";

test("every stored value has a label", () => {
  for (const [values, labels] of [
    [lifeStatus.enumValues, lifeStatusLabels], [whereaboutsStatus.enumValues, whereaboutsLabels],
    [parentRelationType.enumValues, relationTypeLabels], [partnershipKind.enumValues, partnershipKindLabels],
  ] as const) {
    assert.deepEqual(Object.keys(labels).sort(), [...values].sort());
    assert.ok(Object.values(labels).every((label) => label.trim()));
  }
});

test("life years show only what is known", () => {
  assert.equal(lifeYears({ birthYear: 1932, deathYear: 2004 }), "1932 – 2004");
  assert.equal(lifeYears({ birthYear: 1961, deathYear: null }), "n. 1961");
  assert.equal(lifeYears({ deathYear: 2004 }), "f. 2004");
  assert.equal(lifeYears({}), "");
});

test("the summary prefers years, falls back to the status and always flags a missing person", () => {
  const unknown = { lifeStatus: "unknown", whereaboutsStatus: "unknown" } as const;
  assert.equal(personSummary({ ...unknown, lifeStatus: "living", birthYear: 1961 }), "n. 1961");
  assert.equal(personSummary({ ...unknown, lifeStatus: "living" }), "Vive");
  assert.equal(personSummary({ ...unknown, lifeStatus: "deceased" }), "Falleció");
  assert.equal(personSummary(unknown), "Sin fechas");
  assert.equal(personSummary({ ...unknown, whereaboutsStatus: "missing", birthYear: 1950 }), "Paradero desconocido · n. 1950");
  assert.equal(personSummary({ ...unknown, whereaboutsStatus: "missing" }), "Paradero desconocido · Sin fechas");
});
