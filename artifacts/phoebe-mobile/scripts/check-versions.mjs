#!/usr/bin/env node
// Do the app, its widget and Android agree on a version?  `pnpm run check:versions`
//
// App Store Connect rejects an archive whose widget extension version differs from the app
// that contains it, and it is found at UPLOAD, after the archive. That has happened four
// times (commits 00378a86, 9e8e256a, 7ebcccba, and the 12.7 bump in November 2026) because
// the app target is bumped in Xcode, which touches only the target being looked at, while
// the widget and android/app/build.gradle are edited by hand somewhere else.
//
//   Apple rule (exit 1 when broken): the widget's MARKETING_VERSION equals the app's.
//   Convention (a warning):          android versionName equals the app's, so a store listing
//                                    and an iPhone show the same number.
// Reads the working tree, so it sees an uncommitted bump the way Xcode will.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pbx = readFileSync(join(root, "ios/App/App.xcodeproj/project.pbxproj"), "utf8");
const gradle = readFileSync(join(root, "android/app/build.gradle"), "utf8");

const APP = "app.withphoebe.mobile";
const WIDGET = "app.withphoebe.mobile.PhoebeWidget";

// Every build configuration block, keyed by the bundle id it builds.
const versions = new Map(); // bundle id -> Set of MARKETING_VERSION values (Debug + Release)
for (const m of pbx.matchAll(/isa = XCBuildConfiguration;([\s\S]*?)\n\t\t\};/g)) {
  const id = /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/.exec(m[1])?.[1]?.trim();
  const v = /MARKETING_VERSION = ([^;]+);/.exec(m[1])?.[1]?.trim();
  if (!id || !v) continue;
  if (!versions.has(id)) versions.set(id, new Set());
  versions.get(id).add(v);
}
const show = (id) => [...(versions.get(id) ?? [])].join(" / ") || "(not found)";
const one = (id) => { const s = versions.get(id); return s && s.size === 1 ? [...s][0] : null; };

const app = one(APP), widget = one(WIDGET);
const android = /versionName\s+"([^"]+)"/.exec(gradle)?.[1] ?? null;

console.log(`app      ${show(APP)}`);
console.log(`widget   ${show(WIDGET)}`);
console.log(`android  ${android ?? "(not found)"}`);

let bad = false;
if (!app || !widget) {
  console.error("\n✖ could not read one version unambiguously (Debug and Release must agree for each target)");
  bad = true;
} else if (app !== widget) {
  console.error(`\n✖ the widget is ${widget} but the app is ${app}: App Store Connect will reject the upload.`);
  console.error("  Set MARKETING_VERSION on BOTH PhoebeWidget configurations (Debug and Release) to match the app.");
  bad = true;
}
if (app && android && app !== android) {
  console.warn(`\n⚠ android versionName is ${android}, the app is ${app} (build.gradle says to keep them the same).`);
}
if (!bad) console.log("\n✔ app and widget agree");
process.exit(bad ? 1 : 0);
