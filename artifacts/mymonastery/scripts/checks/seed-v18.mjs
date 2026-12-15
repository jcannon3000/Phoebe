// v18 (owner, 2026-12-15): "switch the Henry Nouwen devotion to forward day by
// day in the default routine." Morning Devotion · study · FDD · Examen. An
// untouched device whose Nouwen word we wrote (stamps 12-17) moves to FDD; a
// device that chose another word, or a customised rhythm, is untouched.
import { R, store } from "./_env.mjs";
const seed = await import(R + "guestSeed.ts");
const NO_DEFAULT = { presets: [], default: null, updatedAt: 1, fetchedAt: Date.now() };
const lay = (order, hidden = []) => JSON.stringify({ order, hidden, v: 2 });
const base = {
  "phoebe:guest-seeded-ymd": "2026-10-01",
  "phoebe:office:level:morning": "devotion",
  "phoebe:office:level:evening": "examen",
  "phoebe:routine-presets": JSON.stringify(NO_DEFAULT),
};
const on = (h, k) => !!h && h.order.includes(k) && !(h.hidden || []).includes(k);
const cases = [
  ["fresh device", { "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) },
    { morning: "devotion", evening: "examen", source: "fdd", fdd: true, nouwen: false, study: true }],
  ["v17 untouched device with our Nouwen moves to FDD",
    { ...base, "phoebe:guest-seed-version": "17", "phoebe:office:reflection-source": "nouwen", "phoebe:home-layout": lay(["nouwen", "study"]) },
    { source: "fdd", fdd: true, nouwen: false, study: true }],
  ["v17 untouched device that chose SSJE keeps it",
    { ...base, "phoebe:guest-seed-version": "17", "phoebe:office:reflection-source": "ssje", "phoebe:home-layout": lay(["ssje", "study"]) },
    { source: "ssje", fdd: false, nouwen: false }],
  ["customised device keeps Nouwen",
    { ...base, "phoebe:guest-seed-version": "17", "phoebe:office:level:morning": "office", "phoebe:office:level:evening": "office", "phoebe:office:reflection-source": "nouwen", "phoebe:home-layout": lay(["nouwen"]) },
    { morning: "office", source: "nouwen", nouwen: true, fdd: false }],
];
let bad = 0;
for (const [name, ls, want] of cases) {
  store.clear();
  for (const [k, v] of Object.entries(ls)) store.set(k, v);
  seed.seedGuestRule();
  const h = JSON.parse(store.get("phoebe:home-layout") || "null");
  const got = { morning: store.get("phoebe:office:level:morning"), evening: store.get("phoebe:office:level:evening"),
    source: store.get("phoebe:office:reflection-source"), fdd: on(h, "fdd"), nouwen: on(h, "nouwen"), study: on(h, "study") };
  const miss = Object.entries(want).filter(([k, v]) => got[k] !== v);
  const hid = !!h && (h.hidden || []).includes("nouwen") && !(ls["phoebe:home-layout"] || "").includes("nouwen\"]");
  if (miss.length || hid) bad++;
  console.log(`${miss.length || hid ? "  ✗" : "  ✓"} ${name} → ${JSON.stringify(got)} stamp ${store.get("phoebe:guest-seed-version")}`);
}
console.log(bad ? `✗ ${bad} failing` : "✓ all v18 cases");
process.exit(bad ? 1 : 0);
