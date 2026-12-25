import assert from "node:assert/strict";
import { test } from "node:test";
import { foldText, searchableName } from "../src/lib/fold-text";

test("folding ignores case, accents, composition and surrounding spaces, and limits the length", () => {
  assert.equal(foldText("  Ángela NÚÑEZ "), "angela nunez");
  assert.equal(foldText("Ángela".normalize("NFD")), foldText("Ángela".normalize("NFC")));
  assert.equal(foldText("   "), "");
  assert.equal(foldText("a".repeat(500)).length, 100);
});

test("people are found by any of their names, with the displayed one first", () => {
  const name = searchableName({ displayName: "Abuela Nena", otherNames: "María Ágata Rivera" });
  assert.ok(name.startsWith("abuela nena"));
  for (const word of ["nena", "agata", "rivera"]) assert.ok(name.includes(word), word);
  assert.equal(searchableName({ displayName: "Lucía", otherNames: null }), "lucia");
});
