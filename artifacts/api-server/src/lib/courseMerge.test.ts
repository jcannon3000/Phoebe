// Progress is added up across devices; the owner lost a course to last-write-wins (2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isCourseProgressKey, mergeCourse } from "./courseMerge";

const blob = (completed: string[], updatedAt: number, more = {}) => JSON.stringify({ completed, updatedAt, ...more });
const read = (s: string | null) => JSON.parse(s!) as { completed: string[]; undone?: string[]; lastId?: string; started?: boolean; updatedAt: number };

test("a newer copy that never saw the lessons doesn't take them away", () => {
  const phone = blob(["intro", "turn", "learn", "pray"], 100, { started: true, lastId: "pray" });
  const web = blob(["intro"], 200, { lastId: "intro" });
  assert.deepEqual(read(mergeCourse(phone, web)).completed, ["intro", "learn", "pray", "turn"]);
  assert.equal(mergeCourse(phone, web), mergeCourse(web, phone), "either way round");
});

test("a lesson un-ticked stays off, and ticked again comes back", () => {
  const before = blob(["intro", "turn"], 100);
  const off = blob(["intro"], 200, { undone: ["turn"] });
  assert.deepEqual(read(mergeCourse(before, off)).completed, ["intro"]);
  assert.deepEqual(read(mergeCourse(off, blob(["intro", "turn"], 300))).completed, ["intro", "turn"]);
});

test("one copy, none, or a broken one", () => {
  assert.equal(mergeCourse(null, undefined), null);
  assert.deepEqual(read(mergeCourse(blob(["intro"], 1), "not json")).completed, ["intro"]);
  const once = mergeCourse(blob(["b", "a"], 5), null);
  assert.equal(mergeCourse(once, once), once, "settles");
});

test("a course taken off the home stays off", () => {
  assert.equal(read(mergeCourse(blob(["a"], 1, { started: true }), blob(["a"], 2))).started, undefined);
});

test("only the progress keys", () => {
  assert.ok(isCourseProgressKey("phoebe:course:way-of-love:v1"));
  assert.ok(!isCourseProgressKey("phoebe:course-hidden"));
  assert.ok(!isCourseProgressKey("phoebe:course:way-of-love:quiz:v1"));
});

test("the app's copy is the same file", () => {
  let dir = process.cwd();
  while (!existsSync(path.join(dir, "artifacts/mymonastery")) && dir !== "/") dir = path.dirname(dir);
  const at = (p: string) => readFileSync(path.join(dir, "artifacts", p), "utf8");
  assert.equal(at("mymonastery/src/lib/courseMerge.ts"), at("api-server/src/lib/courseMerge.ts"));
});
