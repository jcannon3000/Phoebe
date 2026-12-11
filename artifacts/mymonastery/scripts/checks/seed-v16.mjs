// v16 (owner, 2026-12-07): "Lets take Cobreathe out of the default routine."
// The mirror of seed-v15.mjs, with the expectations inverted: no device should
// come out of seedGuestRule carrying a breath card WE put there, and a device
// that was never ours keeps whatever it has.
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
const cases = [
  ["fresh device gets NO breath",
    { "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) }, false],
  ["v15 untouched device loses the breath we seeded",
    { ...base, "phoebe:guest-seed-version": "15", "phoebe:home-layout": lay(["nouwen","cobreathe"]) }, false],
  ["v12 untouched device loses it too",
    { ...base, "phoebe:guest-seed-version": "12", "phoebe:home-layout": lay(["nouwen","cobreathe"]) }, false],
  ["v13/v14 untouched device carrying our v12 breath loses it",
    { ...base, "phoebe:guest-seed-version": "14", "phoebe:home-layout": lay(["nouwen","cobreathe","hagiography"]) }, false],
  // The two that must NOT be touched.
  ["a CUSTOMISED device (office/office) keeps its breath",
    { ...base, "phoebe:guest-seed-version": "15", "phoebe:office:level:morning": "office",
      "phoebe:office:level:evening": "office", "phoebe:home-layout": lay(["nouwen","cobreathe"]) }, true],
  ["a pre-v12 device that added the breath ITSELF keeps it",
    { ...base, "phoebe:guest-seed-version": "11", "phoebe:home-layout": lay(["nouwen","cobreathe"]) }, true],
  ["an already-current (v17) device is left entirely alone",
    { ...base, "phoebe:guest-seed-version": "17", "phoebe:home-layout": lay(["nouwen","cobreathe"]) }, true],
];
let bad = 0;
for (const [name, ls, wantBreath] of cases) {
  store.clear();
  for (const [k, v] of Object.entries(ls)) store.set(k, v);
  seed.seedGuestRule();
  const h = JSON.parse(store.get("phoebe:home-layout") || "null");
  const breath = !!h && h.order.includes("cobreathe") && !(h.hidden || []).includes("cobreathe");
  // A removal must leave `order`, never land in `hidden` — hiding would record
  // a choice the person did not make.
  const hid = !!h && (h.hidden || []).includes("cobreathe");
  const ok = breath === wantBreath && !hid;
  if (!ok) bad++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}  → breath ${breath}${hid ? " (WRONGLY HIDDEN)" : ""}, stamp ${store.get("phoebe:guest-seed-version")}`);
}
console.log(bad ? `✗ ${bad} failing` : "✓ all v16 cases");
process.exit(bad ? 1 : 0);
