import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLongDate, historicalDateParts, historicalDateValue, isDateOrderValid, isValidHistoricalDate } from "../src/lib/historical-date";
import { addRelativeSchema, createPartnershipSchema, updatePartnershipSchema } from "../src/lib/tree-form-schemas";

test("compares dates only at the precision both of them have", () => {
  const cases: [string, string, boolean][] = [
    ["", "1990", true], ["1990", "", true], ["", "", true],
    ["1987", "1987", true], ["1987-06", "1987", true], ["1987", "1987-01-01", true], ["1987-06-15", "1987-06", true],
    ["1987", "1986", false], ["1987-06", "1987-05", false], ["1987-06", "1987-05-31", false], ["1987-06-15", "1987-06-14", false],
    ["0850", "1200", true], ["1200", "0850-12-31", false], ["1999-12-31", "2000-01-01", true],
  ];
  for (const [start, end, expected] of cases) assert.equal(isDateOrderValid(start, end), expected, `${start} → ${end}`);
});

test("stored parts and form values convert into each other", () => {
  for (const value of ["", "0001", "0850-03", "1987", "1987-06", "1904-02-29"]) {
    assert.equal(isValidHistoricalDate(value), true);
    const { year, month, day, qualifier } = historicalDateParts(value, "approximate");
    assert.equal(historicalDateValue(year, month, day), value);
    assert.equal(qualifier, value ? "approximate" : null, "A qualifier without a date is not stored.");
  }
  for (const value of ["1900-02-29", "0000", "1987-13", "1987-00", "87", "1987-6", "1987-06-31"]) assert.equal(isValidHistoricalDate(value), false, value);
});

test("long dates read naturally at any precision", () => {
  assert.equal(formatLongDate(1992, 4, 12, "exact"), "12 de abril de 1992");
  assert.equal(formatLongDate(1990, 6, null, "before"), "antes de junio de 1990");
  assert.equal(formatLongDate(1987, null, null, "approximate"), "hacia 1987");
  assert.equal(formatLongDate(1987, 1, 1, "after"), "después de 1 de enero de 1987");
  assert.equal(formatLongDate(1987, 12, null, null), "diciembre de 1987");
  assert.equal(formatLongDate(null, null, null, null), "Fecha desconocida");
});

test("partnership forms accept partial dates, default the qualifier and reject reversed dates", () => {
  const id = (last: string) => `0194c35a-f60a-7c5a-9748-ec474469deb${last}`;
  const person = { displayName: "Ana", givenName: "", familyName: "", lifeStatus: "unknown", whereaboutsStatus: "unknown" };
  const forms = [
    [createPartnershipSchema, { treeId: id("a"), personAId: id("b"), personBId: id("c"), kind: "marriage" }],
    [updatePartnershipSchema, { treeId: id("a"), partnershipId: id("d"), kind: "union" }],
    [addRelativeSchema, { treeId: id("a"), anchorId: id("b"), relationship: "partner", personMode: "new", existingId: "", person, relationType: "biological", kind: "partnership" }],
  ] as const;
  for (const [schema, base] of forms) {
    const parsed = schema.parse({ ...base, startDate: "1987-06", endDate: "1987", endQualifier: "before" });
    assert.deepEqual([parsed.startDate, parsed.startQualifier, parsed.endDate, parsed.endQualifier], ["1987-06", "exact", "1987", "before"]);
    const issue = (dates: object) => schema.safeParse({ ...base, startDate: "", endDate: "", ...dates }).error?.issues[0].path.join(".");
    assert.equal(issue({}), undefined);
    assert.equal(issue({ endDate: "1990" }), undefined);
    assert.equal(issue({ startDate: "1987", endDate: "1986-12" }), "endDate");
    assert.equal(issue({ startDate: "1987-13" }), "startDate");
    assert.equal(issue({ startDate: "1987", startQualifier: "around" }), "startQualifier");
  }
  // Dates belong to couples: leftovers in the form do not block adding a child.
  const child = { ...forms[2][1], relationship: "child", startDate: "1990", endDate: "1980" };
  assert.equal(addRelativeSchema.parse(child).otherParentId, "");
  assert.equal(addRelativeSchema.safeParse({ ...child, otherParentId: id("c") }).success, true);
  assert.equal(addRelativeSchema.safeParse({ ...child, otherParentId: "nadie" }).success, false);
});
