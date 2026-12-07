// v15's SURVIVING assertion: the MORNING SIT.
//
// v15 also seeded Breathing Together, and the breath cases here asserted
// `breath: true`. v16 (owner, 2026-12-07) took Cobreathe out of the default,
// so those expectations are now wrong BY DESIGN — they live in seed-v16.mjs
// with the sign flipped. What stays v15's is the rule about the sit: a device
// stamped 13 or 14 is carrying a morning contemplation nobody chose and loses
// it, while a customised device and one that turned its own sit off are both
// left alone. Do not re-add breath expectations here.
import { R, store } from "./_env.mjs";
const seed = await import(R + "guestSeed.ts");
const NO_DEFAULT = { presets: [], default: null, updatedAt: 1, fetchedAt: Date.now() };
const lay = (order, hidden = []) => JSON.stringify({ order, hidden, v: 2 });
const base = { "phoebe:guest-seeded-ymd": "2026-10-01", "phoebe:office:level:morning": "guided-prayer", "phoebe:office:level:evening": "examen", "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) };
const cases = [
  ["fresh device", { "phoebe:routine-presets": JSON.stringify(NO_DEFAULT) }, { sit: false }],
  ["v14 untouched device carrying the seeded sit", { ...base, "phoebe:guest-seed-version": "14", "phoebe:office:contemplation:morning": "1", "phoebe:office:contemplation-kind:morning": "silent", "phoebe:home-layout": lay(["nouwen","hagiography"]) }, { sit: false }],
  ["v13 untouched device carrying the seeded sit", { ...base, "phoebe:guest-seed-version": "13", "phoebe:office:contemplation:morning": "1", "phoebe:home-layout": lay(["nouwen"]) }, { sit: false }],
  ["v14 device the person CUSTOMISED (office/office) keeps its sit", { ...base, "phoebe:guest-seed-version": "14", "phoebe:office:level:morning": "office", "phoebe:office:level:evening": "office", "phoebe:office:contemplation:morning": "1", "phoebe:home-layout": lay(["nouwen"]) }, { sit: true }],
  ["v14 untouched device whose layout hides the breath — sit still goes", { ...base, "phoebe:guest-seed-version": "14", "phoebe:office:contemplation:morning": "1", "phoebe:home-layout": lay(["nouwen","cobreathe"], ["cobreathe"]) }, { sit: false }],
  ["v12 device never had the sit, so there is none to take", { ...base, "phoebe:guest-seed-version": "12", "phoebe:home-layout": lay(["nouwen"]) }, { sit: false }],
  ["v14 device that turned its sit OFF stays off", { ...base, "phoebe:guest-seed-version": "14", "phoebe:office:contemplation:morning": "0", "phoebe:home-layout": lay(["nouwen"]) }, { sit: false }],
];
let bad = 0;
for (const [name, ls, want] of cases) {
  store.clear(); for (const [k, v] of Object.entries(ls)) store.set(k, v);
  seed.seedGuestRule();
  const sit = store.get("phoebe:office:contemplation:morning") === "1";
  const ok = sit === want.sit;
  if (!ok) bad++;
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}  → sit ${sit}, stamp ${store.get("phoebe:guest-seed-version")}`);
}
console.log(bad ? `✗ ${bad} failing` : "✓ all v15 cases (the sit; the breath is seed-v16.mjs)");
process.exit(bad ? 1 : 0);
