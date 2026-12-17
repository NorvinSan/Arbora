import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_GEDCOM_BYTES } from "../src/lib/gedcom-import";
import { canReviewGedcom, nameAfterGedcomFileChange, type GedcomTreeName } from "../src/lib/gedcom-import-input";

test("GEDCOM only replaces empty or auto-suggested names when the file changes", () => {
  const empty: GedcomTreeName = { source: "suggested", value: "" };
  const suggested = nameAfterGedcomFileChange(empty, "  Los Méndez.GED");
  assert.deepEqual(suggested, { source: "suggested", value: "Los Méndez" });
  assert.equal(nameAfterGedcomFileChange(suggested, "Nueva familia.ged").value, "Nueva familia");

  const manual: GedcomTreeName = { source: "manual", value: "Mi título" };
  assert.equal(nameAfterGedcomFileChange(manual, "primero.ged"), manual);
  assert.equal(nameAfterGedcomFileChange(manual, "reemplazo.ged"), manual);
  assert.equal(nameAfterGedcomFileChange(manual, null), manual);
  assert.equal(nameAfterGedcomFileChange({ ...manual, value: "Los Méndez" }, "Otro.ged").value, "Los Méndez");
  assert.equal(nameAfterGedcomFileChange({ ...manual, value: "   " }, "Nuevo.ged").value, "Nuevo");
});

test("valid inputs are ready to review again after a request; invalid inputs remain blocked", () => {
  const file = { name: "Mis parientes.GED", size: MAX_GEDCOM_BYTES };
  assert.equal(canReviewGedcom("Familia", file, false), true);
  assert.equal(canReviewGedcom("Familia", file, true), false);
  assert.equal(canReviewGedcom("Familia", file, false), true);
  assert.equal(canReviewGedcom("Familia", { ...file, size: MAX_GEDCOM_BYTES + 1 }, false), false);
  assert.equal(canReviewGedcom("Familia", { ...file, size: 0 }, false), false);
  assert.equal(canReviewGedcom("Familia", { ...file, name: "Familia.txt" }, false), false);
  assert.equal(canReviewGedcom("Familia", null, false), false);
  assert.equal(canReviewGedcom("  ", file, false), false);
  assert.equal(canReviewGedcom("A".repeat(201), file, false), false);
});
