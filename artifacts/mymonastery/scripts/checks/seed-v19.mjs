// v19 (owner, 2026-12-16): Praying the Psalms ending in the psalm quiz ·
// Daily Quiz (study) · Forward Day by Day · Examen. A fresh device and an
// untouched v18 device (Morning Devotion · Examen) land on it; a customised
// rhythm is left alone; a device that already said "no quiz" keeps that.
import { R, store } from "./_env.mjs";
const seed = await import(R + "guestSeed.ts");
const NO_DEFAULT = { presets: [], default: null, updatedAt: 1, fetchedAt: Date.now() };
const lay = (order, hidden = []) => JSON.stringify({ order, hidden, v: 2 });
const base = {
  "phoebe:guest-seeded-ymd": "2026-10-01",
  "phoebe:office:level:morning": "devotion",
  "phoebe:office:level:evening": "examen",
  "phoebe:office:reflection-source": "fdd",
  "phoebe:routine-presets": JSON.stringify(NO_DEFAULT),
};
const on = (h, k) => !!h && h.order.includes(k) && !(h.hidden || []).includes(k);
const cases = [
  ["fresh device", { "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) },
    { morning: "psalms", evening: "examen", source: "fdd", quiz: "1", fdd: true, study: true }],
  ["v18 untouched device moves to the Psalms + quiz",
    { ...base, "phoebe:guest-seed-version": "18", "phoebe:home-layout": lay(["fdd", "study"]) },
    { morning: "psalms", evening: "examen", source: "fdd", quiz: "1", fdd: true, study: true }],
  ["v18 untouched device that turned the quiz off keeps it off",
    { ...base, "phoebe:guest-seed-version": "18", "phoebe:office:psalm-quiz:morning": "0", "phoebe:home-layout": lay(["fdd", "study"]) },
    { morning: "psalms", quiz: "0" }],
  ["customised device is untouched",
    { ...base, "phoebe:guest-seed-version": "18", "phoebe:office:level:morning": "office", "phoebe:office:level:evening": "office", "phoebe:home-layout": lay(["fdd"]) },
    { morning: "office", evening: "office", quiz: undefined }],
];
let bad = 0;
for (const [name, ls, want] of cases) {
  store.clear();
  for (const [k, v] of Object.entries(ls)) store.set(k, v);
  seed.seedGuestRule();
  const h = JSON.parse(store.get("phoebe:home-layout") || "null");
  const got = { morning: store.get("phoebe:office:level:morning"), evening: store.get("phoebe:office:level:evening"),
    source: store.get("phoebe:office:reflection-source"), quiz: store.get("phoebe:office:psalm-quiz:morning"), fdd: on(h, "fdd"), study: on(h, "study") };
  const miss = Object.entries(want).filter(([k, v]) => got[k] !== v);
  if (miss.length) bad++;
  console.log(`${miss.length ? "  ✗" : "  ✓"} ${name} → ${JSON.stringify(got)} stamp ${store.get("phoebe:guest-seed-version")}`);
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
