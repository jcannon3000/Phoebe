// LINK-PREVIEW PICTURES that are not the saint quiz's.
//
//   node scripts/og-cards.mjs [http://localhost:23896]
//
// Opens /og-card/<kind> in headless Chrome at 1200x630 and saves the canvas
// as public/og/<kind>.jpg — the same arrangement scripts/saint-quiz-og.mjs
// uses, so the picture a shared link shows is drawn by the app's own code
// (lib/saintQuiz/card.ts) rather than a second copy of the design.
//
// Today that is one card: /g/<token>, a group invite (api-server app.ts).
import { mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const base = (process.argv[2] || "http://localhost:23896").replace(/\/$/, "");
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const dir = path.resolve(root, "public/og");
mkdirSync(dir, { recursive: true });
const tmp = path.join(dir, ".tmp.png");

for (const kind of ["group"]) {
  execFileSync(chrome, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--window-size=1200,630", "--virtual-time-budget=9000",
    `--screenshot=${tmp}`, `${base}/og-card/${kind}`,
  ], { stdio: "ignore" });
  const out = path.join(dir, `${kind}.jpg`);
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "86", tmp, "--out", out], { stdio: "ignore" });
  console.log("wrote", path.relative(process.cwd(), out));
}
rmSync(tmp, { force: true });
