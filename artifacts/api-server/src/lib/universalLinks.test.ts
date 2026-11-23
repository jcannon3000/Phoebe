// Which links open the iOS app. Apple matches a component EXACTLY unless it ends in "*", so a path that is
// missing here opens Safari — silently, because Safari still shows something. It had drifted: the widget's
// Rosary, Lectio, Spirituals, Icons and Pray As You Go cards, /routine/:token and /novena/:id all bounced.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { UNIVERSAL_LINK_PATHS, opensInApp } from "./universalLinks";

test("a pattern is an exact path or ends in * — the only two shapes opensInApp understands", () => {
  for (const p of UNIVERSAL_LINK_PATHS) {
    assert.ok(p.startsWith("/"), `${p} must start with /`);
    const star = p.indexOf("*");
    assert.ok(star === -1 || star === p.length - 1, `${p}: * is only supported at the end`);
  }
  assert.equal(new Set(UNIVERSAL_LINK_PATHS).size, UNIVERSAL_LINK_PATHS.length, "no duplicates");
});

test("exact means exact: /novena does not cover /novena/12", () => {
  assert.equal(opensInApp("/novena"), true);
  assert.equal(opensInApp("/novena/12"), true); // via /novena/*
  assert.equal(opensInApp("/vts-reading"), true);
  assert.equal(opensInApp("/vts-reading/extra"), false);
  assert.equal(opensInApp("/lectio?sunday=1"), true); // the query is not part of the path
});

test("links people are sent open the app", () => {
  for (const p of ["/routine/abc123", "/moment/aaa/bbb", "/saints", "/saints/all", "/communities/join/x/y", "/plans/t"]) {
    assert.equal(opensInApp(p), true, p);
  }
});

test("the App Store hand-off and unknown pages stay in Safari", () => {
  assert.equal(opensInApp("/invite"), false);
  assert.equal(opensInApp("/invite/share"), false);
  assert.equal(opensInApp("/definitely-not-a-page"), false);
  assert.equal(opensInApp("/"), true); // the widget's hero
});

test("every destination the Home Screen widget can link to opens the app", () => {
  // The widget's tap targets are written in the web app (widgetSync.ts) and handed to iOS as
  // https://withphoebe.app<path>. iOS decides app-vs-Safari from the association file alone.
  const file = path.resolve(process.cwd(), "../mymonastery/src/lib/widgetSync.ts");
  if (!existsSync(file)) return; // a checkout without the web app (a server-only export)
  const src = readFileSync(file, "utf8");
  const from = src.indexOf("const STATIC_HREF");
  const to = src.indexOf("// The day's silence goal", from);
  assert.ok(from > -1 && to > from, "widgetSync.ts changed shape: re-point this test at the widget's href table");
  const paths = new Set<string>();
  for (const m of src.slice(from, to).matchAll(/["`](\/[a-z][a-z0-9/-]*)/g)) paths.add(m[1]!);
  assert.ok(paths.size >= 15, `found only ${paths.size} widget destinations — the extraction is broken`);
  for (const p of paths) assert.equal(opensInApp(p), true, `${p} is a widget destination but would open Safari`);
});
