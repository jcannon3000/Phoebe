/**
 * THE LESSON PAGES of the Brother Lawrence course, as Phoebe's reader shows them.
 *
 *   npx tsx scripts/presence-course-pages.mts
 *
 * Reads scripts/presence-course-text.json (the book) and src/lib/presenceCourse/lessons.ts
 * (the path), and writes:
 *   public/texts/presence/<slug>.html   one page per lesson, every part on it, the part
 *                                       shown chosen by ?b=1…n
 *   src/lib/presenceCourse/bites.ts     how many parts each lesson has, for the deck
 *
 * READ IN THE READER, EXACTLY AS A SAINT'S LIFE IS (owner, 2026-12-19: "Make sure when
 * the text is displayed, it looks exactly like the reader view in the other quizzes.
 * Exactly."). A Saints lesson opens Forward Movement's calendar page in the native
 * reader, and readerJS (ios/App/App/BibleWebViewController.swift, scoped to
 * html.phoebe-saint) dresses it. These pages open in the same reader the same way, so
 * the bar, the Back / Next pill, the quiz's green ground and the aA are the reader's
 * own. readerJS does not dress them (its host gate stops at withphoebe.app); they carry
 * its saint-page rules themselves, value for value, under the same html.phoebe-saint
 * class, so the aA's size override (readerTextRules) reaches them too. Measured against
 * a saint's page with readerJS applied, at 390px: the title's top at 30, the text 20px
 * from each edge, 29px/700 title, 20px/1.72 text, the credit and copyright at the foot.
 * The title is in capitals because Forward Movement's names are (the reader sets
 * text-transform:none; "SAINT JOSEPH" is their text), so every lesson title reads the same.
 *
 * window.__phoebeReaderSet is the page's own: iOS calls it on every load and from the
 * Standard button, and Android shows Standard and its leaf ground only where it exists.
 * Standard here is the plain page, black on white. The page also REMEMBERS the choice
 * for its web view (sessionStorage), because iOS pushes it in at commit, which can come
 * before this page's head script has run (readerJS is a user script, so it is always
 * there first; this page isn't). Without that, Standard → Next brought the next part up
 * dressed as the reader under a bar saying "Reader". A new reader is a new web view, a
 * new session, and starts in the reader, as the native side does.
 *
 * ON THE WEB there is no reader, so ?web=1 (study-read adds it) draws the reader's bar
 * and pill in the page, and its Next walks the parts in this tab, then the quiz.
 *
 * PARTS ("bites") are the book's own paragraphs (owner, 2026-12-19: "try to make the
 * different bytes sections that are in the existing text"): never split, only joined
 * when short, so a part runs about 60 to 250 words, most 90 to 200. A letter's heading goes with the
 * paragraph under it, its "Yours, &c." with the one above.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PRESENCE_UNITS } from "../src/lib/presenceCourse/lessons.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, "../public/texts/presence");
const BITES_TS = join(HERE, "../src/lib/presenceCourse/bites.ts");
const TEXT = JSON.parse(readFileSync(join(HERE, "presence-course-text.json"), "utf8")) as {
  sections: Record<string, string[]>;
  notes: Record<string, string>;
};

/** The reader's own title for this course (BibleWebViewController.isQuizReading). */
const READER_TITLE = "Brother Lawrence";
const MIN_WORDS = 90;
const MAX_WORDS = 200;

const words = (p: string) => p.split(/\s+/).filter(Boolean).length;
const isClosing = (p: string) => words(p) <= 10 && /yours/i.test(p);
const isHeading = (p: string) => words(p) <= 8 && p.startsWith("_");

export function bitesOf(paras: string[]): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  for (const p of paras) {
    if (isClosing(p) && (cur.length || out.length)) { (cur.length ? cur : out[out.length - 1]!).push(p); continue; }
    if (!cur.length) { cur.push(p); continue; }
    const w = cur.reduce((n, x) => n + words(x), 0);
    const headingOnly = cur.length === 1 && isHeading(cur[0]!);
    if (headingOnly || (w < MIN_WORDS && w + words(p) <= MAX_WORDS)) { cur.push(p); continue; }
    out.push(cur);
    cur = [p];
  }
  if (cur.length) out.push(cur);
  // A part under 60 words joins its shorter neighbour, if together they stay readable.
  for (let i = 0; i < out.length && out.length > 1; ) {
    const size = (b: string[]) => b.reduce((n, x) => n + words(x), 0);
    if (size(out[i]!) >= 60) { i++; continue; }
    const prev = i > 0 ? size(out[i - 1]!) : Infinity, next = i < out.length - 1 ? size(out[i + 1]!) : Infinity;
    const j = prev <= next ? i - 1 : i + 1;
    if (size(out[i]!) + size(out[j]!) > 250) { i++; continue; }
    const [a, b] = j < i ? [j, i] : [i, j];
    out.splice(a, 2, [...out[a]!, ...out[b]!]);
    i = a;
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The edition's capitals, as words; italics; note marks. */
function inline(s: string): string {
  return esc(s)
    .replace(/\bGOD’S\b/g, "God’s").replace(/\bGOD\b/g, "God").replace(/\bLORD\b/g, "Lord")
    .replace(/\bFATHER\b/g, "Father").replace(/\bJESUS\b/g, "Jesus").replace(/\bCHRIST\b/g, "Christ")
    .replace(/\bHOLY\b/g, "Holy").replace(/\bSPIRIT\b/g, "Spirit")
    .replace(/_([^_]+)_/g, "<em>$1</em>")
    .replace(/\[(\d)\]/g, '<sup class="phoebe-fn">$1</sup>');
}

/**
 * The reader's saint-page rules (readerJS, html.phoebe-saint), copied value for value,
 * plus the shared head's body rules. No !important: nothing here has a publisher's sheet
 * to beat, and the aA's override (which does carry it) has to win.
 */
const CSS = `
@font-face{font-family:"Space Grotesk";font-style:normal;font-weight:300 700;font-display:swap;src:url(/reader/space-grotesk.woff2) format("woff2");}
html{-webkit-text-size-adjust:100%;}
html.phoebe-saint,html.phoebe-saint body{background:transparent;margin:0;padding:0;}
html.phoebe-saint body{padding-top:calc(env(safe-area-inset-top) + 8px);width:auto;max-width:none;color:#F0EDE6;font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif;}
html.phoebe-saint .pray-container,html.phoebe-saint .pray-container *{background-color:transparent;text-align:left;}
html.phoebe-saint .pray-container{padding:16px 20px 0;}
html.phoebe-saint .pray-container h1{font-size:29px;line-height:1.18;font-weight:700;letter-spacing:0;text-transform:none;margin:6px 0 16px;color:#F0EDE6;}
html.phoebe-saint .pray-container p,html.phoebe-saint .pray-container .bio{font-size:20px;line-height:1.72;color:#F0EDE6;margin:0 0 1.15em;}
html.phoebe-saint .pray-container hr{border:0;border-top:1px solid rgba(200,212,192,0.18);height:1px;margin:18px 0;}
html.phoebe-saint .pray-container em.copyright{display:block;font-style:normal;font-size:14px;line-height:1.6;color:rgba(200,212,192,0.72);}
html.phoebe-saint .pray-container .phoebe-saint-credit{font-family:"Space Grotesk",ui-sans-serif,system-ui,sans-serif;font-size:12px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:#A8C5A0;margin:0 0 7px;padding:0;line-height:1.5;}
html.phoebe-saint .phoebe-reader-note{max-width:none;margin:0;padding:10px 0 40px;font-size:12px;line-height:1.6;color:rgba(200,212,192,0.45);}
html.phoebe-saint .phoebe-reader-note a{color:rgba(168,197,160,0.75);text-decoration:underline;}
/* The edition's notes: a small number in the text, the note under its part. */
.phoebe-fn{font-size:.62em;line-height:0;vertical-align:super;margin-left:1px;}
html.phoebe-saint .phoebe-fn{color:#A8C5A0;}
html.phoebe-saint .phoebe-fn-note{font-size:14px;line-height:1.6;color:rgba(200,212,192,0.72);margin:-6px 0 23px;}
/* One part at a time: the title on the first, the foot on the last. */
html[data-bite] .bio{display:none;}
html[data-bite]:not([data-bite="1"]) .pray-container h1{display:none;}
html.phoebe-saint[data-bite]:not([data-bite="1"]) .pray-container{padding-top:22px;}
/* STANDARD: the plain page. */
html.phoebe-standard,html.phoebe-standard body{background:#fff;color:#1a1a1a;margin:0;}
html.phoebe-standard .pray-container{padding:20px;font-family:Georgia,"Times New Roman",serif;font-size:18px;line-height:1.6;}
html.phoebe-standard h1{font-size:26px;font-weight:normal;margin:0 0 16px;}
html.phoebe-standard p{margin:0 0 1em;}
html.phoebe-standard hr{border:0;border-top:1px solid #ccc;margin:18px 0;}
html.phoebe-standard .phoebe-saint-credit{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#555;margin:0 0 6px;}
html.phoebe-standard em.copyright{display:block;font-style:normal;font-size:14px;color:#555;}
html.phoebe-standard .phoebe-fn-note,html.phoebe-standard .phoebe-reader-note{font-size:14px;color:#555;}
html.phoebe-standard .phoebe-reader-note{padding:10px 0 40px;}
/* ON THE WEB: the reader's own bar and pill (BibleWebViewController.buildOfficeNavPill,
   applyOfficePillChrome) and the quiz reading's ground, drawn by the page. */
.phoebe-webbar,.phoebe-webpill{display:none;}
html.phoebe-web{background:linear-gradient(180deg,#183924 0%,#122D1C 50%,#0D2215 100%) fixed;min-height:100%;}
html.phoebe-web body{padding-top:calc(env(safe-area-inset-top) + 52px);padding-bottom:96px;}
html.phoebe-web .phoebe-webbar{display:flex;position:fixed;top:0;left:0;right:0;z-index:5;align-items:center;justify-content:center;height:44px;padding:env(safe-area-inset-top) 12px 0;background:#183924;color:#F0EDE6;font:600 17px/1 -apple-system,system-ui,sans-serif;}
.phoebe-webbar a{position:absolute;top:calc(env(safe-area-inset-top) + 12px);color:#fff;text-decoration:none;font:400 17px/20px -apple-system,system-ui,sans-serif;}
.phoebe-webbar .close{left:14px;}
.phoebe-webbar .next{right:14px;}
html.phoebe-web .phoebe-webpill{display:flex;position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 16px);z-index:5;align-items:center;gap:12px;padding:8px 12px;border-radius:22px;border:1px solid rgba(255,255,255,0.35);background:rgba(24,57,36,0.55);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);font-family:-apple-system,system-ui,sans-serif;white-space:nowrap;}
.phoebe-webpill a{font-size:13px;font-weight:600;text-decoration:none;border-radius:14px;}
.phoebe-webpill .back{color:#F0EDE6;border:1px solid rgba(255,255,255,0.45);padding:6px 14px;}
.phoebe-webpill .back[aria-disabled="true"]{opacity:.4;pointer-events:none;}
.phoebe-webpill .label{font-size:10px;font-weight:600;color:rgba(255,255,255,0.85);letter-spacing:.02em;}
.phoebe-webpill .next{background:#fff;color:#183924;padding:7px 16px;}
@media (min-width:700px){html.phoebe-saint .pray-container{max-width:640px;margin:0 auto;}}
`.trim();

function page(slug: string, name: string, bites: string[][], quizPath: string, deckPath: string, coursePath: string): string {
  const n = bites.length;
  const total = n + 1; // the deck's slides: its opening slide, then one per part
  const notesIn = (b: string[]) => [...b.join(" ").matchAll(/\[(\d)\]/g)].map((m) => m[1]!);
  const parts = bites.map((b, k) => {
    const notes = notesIn(b).map((id) => `<div class="phoebe-fn-note"><sup class="phoebe-fn">${id}</sup> ${inline(TEXT.notes[id]!)}</div>`).join("");
    return `<div class="bio" data-bite="${k + 1}">\n${b.map((p) => `<p>${inline(p)}</p>`).join("\n")}${notes ? `\n${notes}` : ""}\n</div>`;
  }).join("\n");
  // The visible part, chosen before the body is parsed so nothing else flashes.
  const show = Array.from({ length: n }, (_, k) => `html[data-bite="${k + 1}"] .bio[data-bite="${k + 1}"]`).join(",");
  const foot = `html[data-bite]:not([data-bite="${n}"]) .phoebe-foot{display:none;}`;
  const script = `(function(){
var q=new URLSearchParams(location.search),n=${n},b=parseInt(q.get("b")||"1",10);if(!(b>=1&&b<=n))b=1;
var r=document.documentElement;r.setAttribute("data-bite",String(b));
var web=q.get("web")==="1";if(web)r.classList.add("phoebe-web");
var set=function(on){r.classList.toggle("phoebe-saint",!!on);r.classList.toggle("phoebe-standard",!on);try{sessionStorage.setItem("phoebe-reader-on",on?"1":"0");}catch(e){}};
try{if(sessionStorage.getItem("phoebe-reader-on")==="0")set(false);}catch(e){}
window.__phoebeReaderSet=set;
window.__presence={slug:${JSON.stringify(slug)},b:b,n:n,web:web};
document.addEventListener("DOMContentLoaded",function(){
if(!web)return;
var at=function(k){return location.pathname+"?b="+k+"&web=1";};
var next=b<n?at(b+1):${JSON.stringify(quizPath)};
var back=b>1?at(b-1):${JSON.stringify(deckPath)};
document.querySelectorAll("[data-next]").forEach(function(a){a.href=next;});
document.querySelectorAll("[data-back]").forEach(function(a){a.href=back;});
var l=document.querySelector(".phoebe-webpill .label");if(l)l.textContent=(b+1)+" OF ${total} · "+${JSON.stringify(name.toUpperCase())};
});
})();`;
  const title = `${name} · The Practice of the Presence of God`;
  return `<!doctype html>
<html lang="en" class="phoebe-saint" data-phoebe-reader-applied="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>
${CSS}
${show}{display:block;}
${foot}
</style>
<script>${script}</script>
</head>
<body>
<div class="phoebe-webbar" aria-hidden="false"><a class="close" href="${coursePath}" aria-label="Close">✕</a>${esc(READER_TITLE)}<a class="next" data-next href="#">Next →</a></div>
<div class="pray-container">
<h1>${esc(name.toUpperCase())}</h1>
${parts}
<div class="phoebe-foot">
<hr>
<p class="phoebe-reader-note phoebe-saint-credit">The Practice of the Presence of God</p>
<em class="copyright">Brother Lawrence (Nicholas Herman), a lay brother of the Discalced Carmelites in Paris, who died in 1691. From <i>The Practice of the Presence of God</i>, translated from the French (New York: Fleming H. Revell Company). This translation is in the public domain.</em>
<div class="phoebe-reader-note phoebe-saint-shown">Shown in Phoebe’s reader view, a part at a time. The words are the Revell translation’s; Phoebe only divides them and sets them for this screen.</div>
</div>
</div>
<div class="phoebe-webpill"><a class="back" data-back href="#">Back</a><span class="label"></span><a class="next" data-next href="#">Next →</a></div>
</body>
</html>
`;
}

mkdirSync(OUT_DIR, { recursive: true });
for (const f of readdirSync(OUT_DIR)) if (f.endsWith(".html")) unlinkSync(join(OUT_DIR, f));
const counts: Record<string, number> = {};
const report: string[] = [];
for (const u of PRESENCE_UNITS) for (const l of u.lessons) {
  const paras = TEXT.sections[l.section];
  if (!paras) throw new Error(`no section ${l.section}`);
  const bites = bitesOf(paras);
  counts[l.slug] = bites.length;
  const sizes = bites.map((b) => b.reduce((s, p) => s + words(p), 0));
  report.push(`${l.slug.padEnd(20)} ${String(bites.length).padStart(2)} parts  ${sizes.join(" ")}`);
  writeFileSync(join(OUT_DIR, `${l.slug}.html`), page(
    l.slug, l.name, bites,
    `/study-quiz?presence=${encodeURIComponent(l.slug)}&go=1`,
    `/study-read?presence=${encodeURIComponent(l.slug)}`,
    "/presence-course",
  ));
}
writeFileSync(BITES_TS, [
  "/**",
  " * How many parts each lesson's page has. GENERATED by scripts/presence-course-pages.mts",
  " * with the pages themselves (public/texts/presence); regenerate, don't edit.",
  " */",
  `export const PRESENCE_BITES: Record<string, number> = ${JSON.stringify(counts, null, 2)};`,
  "",
].join("\n"));
console.log(report.join("\n"));
console.log(`\nwrote ${Object.keys(counts).length} pages to public/texts/presence and src/lib/presenceCourse/bites.ts`);
