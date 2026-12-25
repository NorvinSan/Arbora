import assert from "node:assert/strict";
import { test } from "node:test";
import { glanceAtGedcom } from "../src/lib/gedcom-glance";

test("reads the version from the header only, whatever the line endings", () => {
  assert.equal(glanceAtGedcom("0 HEAD\r\n1 SOUR Programa\r\n2 VERS 12.1\r\n1 GEDC\r\n2 VERS 5.5.1\r\n0 TRLR").version, "5.5.1");
  assert.equal(glanceAtGedcom("\uFEFF0 HEAD\n1 GEDC\n2 VERS 7.0\n0 TRLR").version, "7.0");
  assert.equal(glanceAtGedcom("hola").version, "");
});

test("shows one clean name per person, four at most", () => {
  const people = ["Ana /Ruiz/", "Luis", "Eva /Gil/", "Rosa", "Pablo"].map((name, i) => `0 @I${i}@ INDI\n1 NAME ${name}\n1 NAME Otro`).join("\n");
  assert.deepEqual(glanceAtGedcom(`0 HEAD\n${people}\n0 @F1@ FAM\n0 TRLR`).names, ["Ana Ruiz", "Luis", "Eva Gil", "Rosa"]);
});
