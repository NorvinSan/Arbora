import assert from "node:assert/strict";
import { test } from "node:test";
import { profilePath } from "../src/lib/tree-exploration-options";

test("profile opened from another directory entry keeps the active branch and guide", () => {
  for (const mode of ["ancestors", "descendants"]) {
    assert.equal(profilePath("tree", "personB", { focus: "personA", mode, generations: 3, guide: true }),
      `/dashboard/trees/tree/people/personB?focus=personA&generations=3&mode=${mode}&guide=1`);
  }
});

test("unfocused, invalid or missing options cannot manufacture a branch", () => {
  assert.equal(profilePath("tree", "person", { focus: null, mode: "descendants", generations: 0, guide: false }),
    "/dashboard/trees/tree/people/person?focus=person&generations=4");
  assert.equal(profilePath("tree", "person", { focus: "x&mode=ancestors", mode: "bogus", generations: 13, guide: false }),
    "/dashboard/trees/tree/people/person?focus=x%26mode%3Dancestors&generations=4");
});
