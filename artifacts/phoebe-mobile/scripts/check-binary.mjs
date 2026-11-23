#!/usr/bin/env node
// What App Store Connect reads out of a BUILT app, checked before the upload instead of after it.
//   pnpm run check:binary <path/to/App.app>
// A simulator-free Release build for a device gives one:
//   xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -sdk iphoneos \
//     -destination 'generic/platform=iOS' -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO build
//   pnpm run check:binary /tmp/dd/Build/Products/Release-iphoneos/App.app
// (An archive's own .app works too: <name>.xcarchive/Products/Applications/App.app.)
//
// Each check is something that cost a rejected or silently broken upload, or nearly did:
//   1. A framework that needs a purpose string (MusicKit, Contacts, ...) is linked, so the Info.plist
//      must carry the key — whether or not the feature is switched on (ITMS-90683). PhoebeMusicPlugin
//      kept MusicKit linked for two months after the key was removed.
//   2. A "required reason" API the app's code calls (mach_absolute_time, UserDefaults, stat, ...) must
//      be declared in the PrivacyInfo.xcprivacy of the SAME bundle (ITMS-91053). The widget is its own
//      bundle, and mach_absolute_time was missing from the app's.
//   3. Nothing links libswiftWebKit: an Xcode 27.1 binary that calls Swift's callAsyncJavaScript fails
//      to launch on iOS 18 and earlier (Cap-go/capacitor-updater#1004). Our deployment target is 15.
//   4. The app and every extension carry the same version and build number.
// Exit 1 on any ✖; ⚠ is information (a third-party framework we do not own).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";

const appPath = process.argv[2];
if (!appPath || !existsSync(join(appPath, "Info.plist"))) {
  console.error("usage: check-binary.mjs <path/to/App.app>   (the folder that holds Info.plist)");
  process.exit(2);
}

const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };
const plist = (file) => { const s = run("plutil", ["-convert", "json", "-o", "-", file]); return s ? JSON.parse(s) : null; };

// A "bundle" = something with an Info.plist and one executable: the app, each appex, each framework.
function bundle(dir, kind) {
  const info = plist(join(dir, "Info.plist"));
  if (!info) return null;
  const exe = join(dir, info.CFBundleExecutable ?? basename(dir).replace(/\.\w+$/, ""));
  return { dir, kind, name: basename(dir), info, exe: existsSync(exe) ? exe : null, manifest: plist(join(dir, "PrivacyInfo.xcprivacy")) };
}
const app = bundle(appPath, "app");
const subdirs = (parent, ext) => existsSync(join(appPath, parent)) ? readdirSync(join(appPath, parent)).filter((d) => d.endsWith(ext)).map((d) => join(appPath, parent, d)) : [];
const extensions = subdirs("PlugIns", ".appex").map((d) => bundle(d, "extension")).filter(Boolean);
const frameworks = subdirs("Frameworks", ".framework").map((d) => bundle(d, "framework")).filter(Boolean);
const everything = [app, ...extensions, ...frameworks].filter((b) => b.exe);

let failed = false;
const fail = (msg) => { failed = true; console.log(`  ✖ ${msg}`); };
const warn = (msg) => console.log(`  ⚠ ${msg}`);
const ok = (msg) => console.log(`  ✔ ${msg}`);

// ── 1. purpose strings ──────────────────────────────────────────────────────
console.log("\nPurpose strings (Info.plist keys the linked frameworks require)");
const NEEDS = {
  MusicKit: ["NSAppleMusicUsageDescription"],
  MediaPlayer: [], // only the media-library classes ask; MusicKit is the one that did
  Contacts: ["NSContactsUsageDescription"],
  CoreLocation: ["NSLocationWhenInUseUsageDescription"],
  LocalAuthentication: ["NSFaceIDUsageDescription"],
  Photos: ["NSPhotoLibraryUsageDescription"],
  PhotosUI: [],
  EventKit: ["NSCalendarsUsageDescription"],
  CoreMotion: ["NSMotionUsageDescription"],
  Speech: ["NSSpeechRecognitionUsageDescription"],
  CoreBluetooth: ["NSBluetoothAlwaysUsageDescription"],
  HealthKit: ["NSHealthShareUsageDescription"],
};
const linked = new Map(); // framework name -> bundles that link it
for (const b of everything) {
  for (const line of run("otool", ["-L", b.exe]).split("\n").slice(1)) {
    const m = /\/([A-Za-z0-9]+)\.framework\//.exec(line);
    if (m) linked.set(m[1], [...(linked.get(m[1]) ?? []), b.name]);
  }
}
let purposeOk = true;
for (const [fw, keys] of Object.entries(NEEDS)) {
  if (!linked.has(fw)) continue;
  for (const key of keys) {
    if (app.info[key]) continue;
    purposeOk = false;
    fail(`${fw}.framework is linked (by ${[...new Set(linked.get(fw))].join(", ")}) but Info.plist has no ${key}`);
  }
}
if (purposeOk) ok(`every linked framework that needs a key has it (${[...linked.keys()].filter((f) => NEEDS[f]?.length).join(", ") || "none needed"})`);

// ── 2. required-reason APIs ─────────────────────────────────────────────────
console.log("\nRequired-reason APIs (each bundle's own PrivacyInfo.xcprivacy)");
const CATEGORIES = {
  NSPrivacyAccessedAPICategorySystemBootTime: ["_mach_absolute_time"],
  NSPrivacyAccessedAPICategoryUserDefaults: ["_OBJC_CLASS_$_NSUserDefaults"],
  NSPrivacyAccessedAPICategoryFileTimestamp: ["_stat", "_fstat", "_lstat", "_getattrlist", "_fgetattrlist", "_getattrlistbulk", "_NSFileModificationDate", "_NSFileCreationDate"],
  NSPrivacyAccessedAPICategoryDiskSpace: ["_statfs", "_fstatfs", "_statvfs", "_fstatvfs"],
};
for (const b of [app, ...extensions]) {
  const undef = new Set(run("nm", ["-u", b.exe]).split("\n").map((l) => l.trim().split(/\s+/).pop()));
  const declared = new Map((b.manifest?.NSPrivacyAccessedAPITypes ?? []).map((t) => [t.NSPrivacyAccessedAPIType, t.NSPrivacyAccessedAPITypeReasons ?? []]));
  const used = Object.entries(CATEGORIES).filter(([, syms]) => syms.some((s) => undef.has(s)));
  if (!b.manifest) { if (used.length) fail(`${b.name} calls ${used.map(([c]) => c.replace("NSPrivacyAccessedAPICategory", "")).join(", ")} and has no PrivacyInfo.xcprivacy`); else ok(`${b.name}: no required-reason API used, no manifest needed`); continue; }
  let all = true;
  for (const [cat] of used) {
    if (!(declared.get(cat)?.length)) { all = false; fail(`${b.name} uses ${cat.replace("NSPrivacyAccessedAPICategory", "")} but its manifest declares no reason for it`); }
  }
  if (all) ok(`${b.name}: ${used.length ? used.map(([c]) => c.replace("NSPrivacyAccessedAPICategory", "") + " " + declared.get(c).join("/")).join(", ") : "nothing used"} — all declared`);
}
for (const f of frameworks) {
  const undef = run("nm", ["-u", f.exe]);
  const used = Object.entries(CATEGORIES).filter(([, syms]) => syms.some((s) => undef.split("\n").some((l) => l.trim().endsWith(" " + s) || l.trim() === s)));
  const missing = used.filter(([cat]) => !(f.manifest?.NSPrivacyAccessedAPITypes ?? []).some((t) => t.NSPrivacyAccessedAPIType === cat));
  if (missing.length && !app.manifest?.NSPrivacyAccessedAPITypes?.some((t) => missing.some(([c]) => c === t.NSPrivacyAccessedAPIType))) {
    warn(`${f.name} (third party) uses ${missing.map(([c]) => c.replace("NSPrivacyAccessedAPICategory", "")).join(", ")} with no manifest of its own, and the app does not declare it either`);
  }
}

// ── 3. libswiftWebKit ───────────────────────────────────────────────────────
console.log("\nlibswiftWebKit");
const swiftWebKit = everything.filter((b) => /libswiftWebKit/.test(run("otool", ["-L", b.exe])));
if (swiftWebKit.length) fail(`linked by ${swiftWebKit.map((b) => b.name).join(", ")} — fails to launch on iOS 18 and earlier; find the Swift WebKit call (callAsyncJavaScript) and use the Objective-C one`);
else ok("not linked by any binary");

// ── 4. versions ─────────────────────────────────────────────────────────────
console.log("\nVersions");
const v = (b) => `${b.info.CFBundleShortVersionString} (${b.info.CFBundleVersion})`;
console.log(`    app ${v(app)}   built with ${app.info.DTSDKName ?? "?"}   runs on iOS ${app.info.MinimumOSVersion}+`);
for (const e of extensions) {
  const same = e.info.CFBundleShortVersionString === app.info.CFBundleShortVersionString && e.info.CFBundleVersion === app.info.CFBundleVersion;
  (same ? ok : fail)(`${e.name} ${v(e)}${same ? " matches the app" : ` differs from the app ${v(app)}`}`);
}

console.log(failed ? "\n✖ fix the above before archiving" : "\n✔ nothing App Store Connect is known to reject");
process.exit(failed ? 1 : 0);
