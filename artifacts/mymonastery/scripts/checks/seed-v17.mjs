// v17 (owner, 2026-12-10): "morning devotion, the quiz, the Henry Nouwen
// devotional, and the examine." Morning Devotion · study · Nouwen · Examen;
// the feast card leaves (only where we seeded it); a customised device is untouched.
import { R, store } from "./_env.mjs";
const seed = await import(R + "guestSeed.ts");
const NO_DEFAULT = { presets: [], default: null, updatedAt: 1, fetchedAt: Date.now() };
const lay = (order, hidden = []) => JSON.stringify({ order, hidden, v: 2 });
const base = {
  "phoebe:guest-seeded-ymd": "2026-10-01",
  "phoebe:office:level:morning": "guided-prayer",
  "phoebe:office:level:evening": "examen",
  "phoebe:routine-presets": JSON.stringify(NO_DEFAULT),
};
const on = (h, k) => !!h && h.order.includes(k) && !(h.hidden || []).includes(k);
const cases = [
  ["fresh device", { "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) },
    { morning: "devotion", evening: "examen", study: true, nouwen: true, hagiography: false }],
  ["v16 untouched device moves over", { ...base, "phoebe:guest-seed-version": "16", "phoebe:home-layout": lay(["nouwen","hagiography"]) },
    { morning: "devotion", evening: "examen", study: true, nouwen: true, hagiography: false }],
  ["v16 untouched device that REMOVED study keeps it off", { ...base, "phoebe:guest-seed-version": "16", "phoebe:home-layout": lay(["nouwen"], ["study"]) },
    { morning: "devotion", study: false }],
  ["customised device untouched", { ...base, "phoebe:guest-seed-version": "16", "phoebe:office:level:morning": "office", "phoebe:office:level:evening": "office", "phoebe:home-layout": lay(["nouwen","hagiography"]) },
    { morning: "office", evening: "office", study: false, hagiography: true }],
  ["v11 device keeps a feast card it may have added", { ...base, "phoebe:guest-seed-version": "11", "phoebe:home-layout": lay(["nouwen","hagiography"]) },
    { morning: "devotion", study: true, hagiography: true }],
];
let bad = 0;
for (const [name, ls, want] of cases) {
  store.clear();
  for (const [k, v] of Object.entries(ls)) store.set(k, v);
  seed.seedGuestRule();
  const h = JSON.parse(store.get("phoebe:home-layout") || "null");
  const got = { morning: store.get("phoebe:office:level:morning"), evening: store.get("phoebe:office:level:evening"),
    study: on(h, "study"), nouwen: on(h, "nouwen"), hagiography: on(h, "hagiography") };
  const miss = Object.entries(want).filter(([k, v]) => got[k] !== v);
  const hid = !!h && (h.hidden || []).includes("hagiography") && !(ls["phoebe:home-layout"] || "").includes('"hagiography"]');
  if (miss.length || hid) bad++;
  console.log(`${miss.length || hid ? "  ✗" : "  ✓"} ${name} → ${JSON.stringify(got)} stamp ${store.get("phoebe:guest-seed-version")}`);
}
console.log(bad ? `✗ ${bad} failing` : "✓ all v17 cases");
process.exit(bad ? 1 : 0);
