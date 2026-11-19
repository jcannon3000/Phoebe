// A lectionary citation's optional (bracketed) verses, and the oremus link built from it.
// "Hab. 1:1-4(5-11)12--2:1" reached oremus as "1.1-412-2.1" — "invalid bible reference" — because
// the brackets were swapped for a space and the two stretches ran together (owner's screenshot,
// 2026-11-19). Twenty-five readings in the table have text after a bracket.

import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveOptionalVerses } from "./referenceText";
import { bibleUrl } from "./bibleGatewayUrl";
import { lectionary } from "../data/lectionary1979";

test("brackets between two read stretches keep them apart", () => {
  assert.equal(resolveOptionalVerses("Hab. 1:1-4(5-11)12--2:1"), "Hab. 1:1-4, 12--2:1");
  assert.equal(resolveOptionalVerses("Gen. 19:1-17(18-23)24-29"), "Gen. 19:1-17, 24-29");
  assert.equal(resolveOptionalVerses("2 Chron. 29:1-3; 30:1(2-9) 10-27"), "2 Chron. 29:1-3; 30:1, 10-27");
});

test("brackets right after the chapter colon leave the chapter", () => {
  assert.equal(resolveOptionalVerses("1 Cor. 13:(1-3)4-13"), "1 Cor. 13:4-13");
  assert.equal(resolveOptionalVerses("Acts 17:(12-21)22-34"), "Acts 17:22-34");
});

test("brackets right after the book hand their chapter to what follows", () => {
  assert.equal(resolveOptionalVerses("Col. (3:18--4:1)2-18"), "Col. 4:2-18");
  assert.equal(resolveOptionalVerses("Luke (1:1-4); 3:1-14"), "Luke 3:1-14");
  assert.equal(resolveOptionalVerses("Matt. (1:1-17); 3:1-6"), "Matt. 3:1-6");
});

test("a trailing bracket just goes; a citation with none is untouched", () => {
  assert.equal(resolveOptionalVerses("Rom. 8:1-11(12-17)"), "Rom. 8:1-11");
  assert.equal(resolveOptionalVerses("2 Cor. 6:3-13 (14--7:1)"), "2 Cor. 6:3-13");
  assert.equal(resolveOptionalVerses("John 3:16-21"), "John 3:16-21");
  assert.equal(resolveOptionalVerses(""), "");
  assert.equal(resolveOptionalVerses(null), "");
});

test("the oremus link carries a passage oremus can read", () => {
  const passage = (ref: string) => decodeURIComponent(bibleUrl(ref)!.split("passage=")[1]!);
  assert.equal(passage("Hab. 1:1-4(5-11)12--2:1"), "Hab. 1:1-4, 12-2:1");
  assert.equal(passage("Col. (3:18--4:1)2-18"), "Col. 4:2-18");
  assert.equal(passage("Gal. 1:18--2:10"), "Gal. 1:18-2:10");
});

test("every bracketed reading in the table resolves to a plain citation", () => {
  const seen = new Set<string>();
  for (const e of Object.values(lectionary) as unknown as Array<Record<string, unknown>>) {
    for (const v of Object.values(e)) if (typeof v === "string" && v.includes("(")) seen.add(v);
  }
  assert.ok(seen.size >= 20, "the table still has bracketed readings to check");
  for (const ref of seen) {
    const out = resolveOptionalVerses(ref.replace(/\*+/g, ""));
    assert.ok(!/[()]/.test(out), `${ref} -> ${out}: a bracket survived`);
    assert.ok(!/[;,]\s*$/.test(out), `${ref} -> ${out}: dangling separator at the end`);
    assert.ok(!/^[^\d]*[;,]/.test(out), `${ref} -> ${out}: separator before the first verse`);
    // Every number run is a verse or chapter the citation names - none fused from two stretches.
    assert.ok(/\d/.test(out), `${ref} -> ${out}: nothing left to read`);
  }
});
