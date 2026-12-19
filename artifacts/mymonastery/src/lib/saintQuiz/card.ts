/**
 * THE RESULT CARD, drawn on a canvas (3 by 5, 1500x900), so what a person sees
 * on the page is the very picture they save or post — no screenshot of HTML.
 *
 * A green ground, darker at the top and lighter toward the bottom (owner,
 * 2026-12-17: "maybe a little darker, and a gradient, dark to lighter
 * vertically"), no frame, no glow and no shadows. Left: a tear-off calendar leaf with the feast
 * date. Middle: "I am", the name, a line about them. Right: their five biggest
 * traits as bars, the same rows as the page's "Your traits" (owner, 2026-12-17:
 * "take the triangle out and just have the traits with like loading bars like on
 * the page … top 5"). Bottom: the two runners-up, and Phoebe — a plain cut-out.
 */
import { saintById, type QuizResult } from "./engine";
import { QUESTIONS, SAINTS, TRAIT_WORD, type TraitKey } from "./data";
import { SPLASH_PHOTO } from "@/lib/earthPhotos";

export const CARD_W = 1500;
export const CARD_H = 900;
export const OG_W = 1200;
export const OG_H = 630;

const FONT = '"Space Grotesk", system-ui, sans-serif';
const WARM = "#F0EDE6";

/**
 * THE GROUND. Leaf is the one in use (owner, 2026-12-17, after trying green and a
 * cathedral purple: "no go back to leaf"); the others stay reachable on the card
 * route with ?ground=green|cathedral for comparison. Each is a whole palette, so
 * the accents suit the ground they sit on. If the leaf photo fails to load, the
 * card falls back to the green gradient.
 */
export type Ground = "green" | "cathedral" | "leaf";
interface Palette {
  top: string; bottom: string; accent: string; accent2: string; soft: string;
  ink: string; inkSoft: string; band: string; hole: string; bar: string;
}
const GREEN_PALETTE: Palette = {
  top: "#0D2918", bottom: "#1D4E33", accent: "#A8C5A0", accent2: "#8FAF96", soft: "#CFE0CB",
  ink: "#123524", inkSoft: "#4E6B58", band: "#A8C5A0", hole: "#17402B", bar: "#7FC48A",
};
const PALETTES: Record<Ground, Palette> = {
  green: GREEN_PALETTE,
  // Cathedral violet with limestone and lavender, in the spirit of Washington
  // National Cathedral — not its brand colours.
  cathedral: {
    top: "#170D27", bottom: "#3A2358", accent: "#C9B8E6", accent2: "#A897C9", soft: "#E2D8F1",
    ink: "#2A1846", inkSoft: "#6B5A86", band: "#C9B8E6", hole: "#241338", bar: "#B49BE6",
  },
  // Phoebe's own leaf photograph under a dark green veil; the green palette on top.
  leaf: GREEN_PALETTE,
};
let P: Palette = GREEN_PALETTE;
let G: Ground = "green";
let leafPhoto: HTMLImageElement | null = null;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A 24-grid stroke glyph for each trait. */
export const TRAIT_GLYPH: Record<TraitKey, string> = {
  P: "M5 9v6M9 6v12M13 8.5v7M17 5v14",
  J: "M12 4v15M7 19h10M5 8h14M5 8l-3 7h6zM19 8l-3 7h6z",
  C: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  M: "M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z",
  R: "M12 3c2 3 4 5 4 9a4 4 0 0 1-8 0c0-4 2-6 4-9zM5 21h14",
  K: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  B: "M3 8h18v5H3zM3 13h8v5H3zM11 13h10v5H11zM8 3h8v5H8z",
  A: "M12 3l2.4 5.6 6 .6-4.5 4 1.4 6L12 16l-5.3 3.2 1.4-6-4.5-4 6-.6z",
  U: "M2 17h20M5 17c0-5 3-8 7-8s7 3 7 8M8 17v-4M12 17v-8M16 17v-4",
};

/** Space Grotesk, proved applied (a measure against the fallback), not just requested. */
export async function ensureCardFont(): Promise<void> {
  const probe = document.createElement("canvas").getContext("2d");
  const sample = "Which Episcopal saint are you";
  const applied = (): boolean => {
    if (!probe) return true;
    return ["400", "600", "700"].every((w) => {
      probe.font = `${w} 100px "Space Grotesk", serif`;
      const withFace = probe.measureText(sample).width;
      probe.font = `${w} 100px serif`;
      return Math.abs(withFace - probe.measureText(sample).width) > 0.5;
    });
  };
  try {
    const fonts = (document as unknown as { fonts?: { load: (f: string) => Promise<unknown> } }).fonts;
    for (let tries = 0; tries < 25 && !applied(); tries++) {
      await Promise.all(["400", "500", "600", "700"].map((w) => fonts?.load(`${w} 40px "Space Grotesk"`)));
      if (applied()) break;
      await new Promise((r) => window.setTimeout(r, 100));
    }
  } catch { /* the fallback face still draws a legible card */ }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const t = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => { window.clearTimeout(t); resolve(img); };
    img.onerror = () => { window.clearTimeout(t); resolve(null); };
    img.src = src;
  });
}

type Ctx = CanvasRenderingContext2D;

/** The ground: a vertical gradient, dark at the top to lighter at the bottom — over the leaf photo for "leaf". */
function paintGround(ctx: Ctx, w: number, h: number) {
  if (G === "leaf" && leafPhoto) {
    const iw = leafPhoto.naturalWidth, ih = leafPhoto.naturalHeight;
    const k = Math.max(w / iw, h / ih);
    ctx.drawImage(leafPhoto, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    const veil = ctx.createLinearGradient(0, 0, 0, h);
    veil.addColorStop(0, "rgba(5,20,11,0.86)");
    veil.addColorStop(1, "rgba(9,32,18,0.66)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, P.top);
  g.addColorStop(1, P.bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

interface TextOpts { size: number; weight?: number; color: string; align?: CanvasTextAlign; track?: number }
const setFont = (ctx: Ctx, size: number, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}`; };

/** Text with CSS-style letter-spacing (em), drawn by hand: ctx.letterSpacing is not on every WebView. */
function text(ctx: Ctx, s: string, x: number, y: number, o: TextOpts) {
  setFont(ctx, o.size, o.weight);
  ctx.fillStyle = o.color;
  ctx.textBaseline = "top";
  const track = (o.track ?? 0) * o.size;
  if (!track) {
    ctx.textAlign = o.align ?? "left";
    ctx.fillText(s, x, y);
    return;
  }
  const chars = [...s];
  const widths = chars.map((c) => ctx.measureText(c).width + track);
  const total = widths.reduce((a, b) => a + b, 0) - track;
  let cx = (o.align === "center") ? x - total / 2 : (o.align === "right") ? x - total : x;
  ctx.textAlign = "left";
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i]!; });
}

function measure(ctx: Ctx, s: string, size: number, weight: number, track = 0): number {
  setFont(ctx, size, weight);
  return ctx.measureText(s).width + [...s].length * track * size - track * size;
}

function wrap(ctx: Ctx, s: string, maxW: number, size: number, weight: number): string[] {
  setFont(ctx, size, weight);
  const out: string[] = [];
  let line = "";
  for (const word of s.split(/\s+/)) {
    const t = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function glyph(ctx: Ctx, key: TraitKey, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(TRAIT_GLYPH[key]));
  ctx.restore();
}

/** The date for a runner-up or a leaf: "Feb 13", or the word for someone off the calendar. */
export function whenLabel(id: string): string {
  return saintById(id)?.when ?? "";
}

function drawLeaf(ctx: Ctx, id: string) {
  const s = saintById(id)!;
  const L = s.leaf;
  const x = 84, y = 206, w = 244, h = 392;
  const martyr = L.kind === "feast" && !!L.martyr;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((-2.2 * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  rr(ctx, 0, 0, w, h, 16);
  ctx.fillStyle = WARM;
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, w, h, 16);
  ctx.clip();
  ctx.fillStyle = martyr ? "#A33F36" : P.band;
  ctx.fillRect(0, 0, w, 74);
  ctx.fillStyle = P.hole;
  for (const hx of [67.5, 176.5]) { ctx.beginPath(); ctx.arc(hx, 24.5, 9.5, 0, Math.PI * 2); ctx.fill(); }
  const bandText = L.kind === "feast" ? "Feast day" : L.kind === "living" ? "Living witness" : L.kind === "famous" ? `Famous ${L.church}` : "Remembered";
  // Longer labels ("Famous Episcopalian") step down until they sit inside the band.
  let bandSize = 18;
  while (bandSize > 12 && measure(ctx, bandText.toUpperCase(), bandSize, 700, 0.2) > w - 28) bandSize -= 1;
  text(ctx, bandText.toUpperCase(), w / 2, 40 + (18 - bandSize) / 2, { size: bandSize, weight: 700, color: martyr ? "#F7ECE8" : P.ink, align: "center", track: 0.2 });
  if (L.kind === "feast") {
    text(ctx, String(L.day), w / 2, 98, { size: 164, weight: 700, color: P.ink, align: "center" });
    text(ctx, MONTHS[L.month - 1]!.toUpperCase(), w / 2, 270, { size: 34, weight: 700, color: P.ink, align: "center", track: 0.26 });
    text(ctx, martyr ? "Martyr" : "Lesser Feast", w / 2, 354, { size: 16, weight: 500, color: P.inkSoft, align: "center", track: 0.08 });
  } else {
    // A plain cross, then who they are.
    ctx.strokeStyle = P.ink; ctx.lineWidth = 7; ctx.lineCap = "round";
    const ox = (w - 90) / 2, oy = 108, k = 90 / 48;
    ctx.beginPath(); ctx.moveTo(ox + 24 * k, oy + 4 * k); ctx.lineTo(ox + 24 * k, oy + 56 * k);
    ctx.moveTo(ox + 10 * k, oy + 20 * k); ctx.lineTo(ox + 38 * k, oy + 20 * k); ctx.stroke();
    const lines = wrap(ctx, L.who, w - 36, 26, 700);
    lines.forEach((ln, i) => text(ctx, ln, w / 2, 244 + i * 31, { size: 26, weight: 700, color: P.ink, align: "center" }));
  }
  ctx.restore();
  ctx.restore();
}

/** Shrink the name until it sits on two lines (three at the smallest) inside the column. */
function fitName(ctx: Ctx, name: string, maxW: number): { size: number; lines: string[] } {
  for (const size of [88, 80, 72, 64, 56]) {
    const lines = wrap(ctx, name, maxW, size, 700);
    const widest = Math.max(...lines.map((l) => measure(ctx, l, size, 700)));
    if (lines.length <= 2 && widest <= maxW) return { size, lines };
  }
  return { size: 56, lines: wrap(ctx, name, maxW, 56, 700) };
}

/**
 * A QR code to the quiz, top right (owner, 2026-12-17: "What if there was a qr code
 * in the top right that would take people to this"), so anyone who sees a posted
 * card can scan it and take the quiz. The link never changes, so the pattern is
 * fixed: made once with qrcode.react (level M) from https://withphoebe.app/saint-quiz.
 */
const QUIZ_QR = [
  "11111110000000100111101111111",
  "10000010101011000011001000001",
  "10111010010110010000101011101",
  "10111010010111001011101011101",
  "10111010110011001001001011101",
  "10000010010110111001001000001",
  "11111110101010101010101111111",
  "00000000010010010111000000000",
  "10101010001110001100000010010",
  "10111100100111011100101001001",
  "10111011010100111010001010111",
  "01110101010001101111010110010",
  "10001011000010111100111001011",
  "00100000101100110000111001001",
  "11101110110111001010100011011",
  "00110100010010000110110001010",
  "00000110100010010101111101011",
  "00101000111101001000011001101",
  "10000110111100100100010110011",
  "01011101101111110101101111010",
  "10100010001010111100111110000",
  "00000000101110101111100010111",
  "11111110011101000001101011011",
  "10000010000100011100100011000",
  "10111010110000000110111110001",
  "10111010010010001001100110111",
  "10111010111000100000100111001",
  "10000010010011110111100010010",
  "11111110110000100101111111011",
];

function drawQuizQr(ctx: Ctx, x: number, y: number, size: number, ink: string) {
  const n = QUIZ_QR.length;
  const quiet = 3;  // light modules around the code, so a scanner finds its edge
  const m = size / (n + quiet * 2);
  ctx.fillStyle = WARM;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, size, size, 12);
  else ctx.rect(x, y, size, size);
  ctx.fill();
  ctx.fillStyle = ink;
  QUIZ_QR.forEach((row, ry) => {
    // Each run of dark modules as one rectangle on whole pixels, so no hairline seams.
    for (let cx = 0; cx < n;) {
      if (row[cx] !== "1") { cx++; continue; }
      let end = cx;
      while (end < n && row[end] === "1") end++;
      const x0 = Math.round(x + (quiet + cx) * m), x1 = Math.round(x + (quiet + end) * m);
      const y0 = Math.round(y + (quiet + ry) * m), y1 = Math.round(y + (quiet + ry + 1) * m);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      cx = end;
    }
  });
}

async function drawCardAt(ctx: Ctx, r: QuizResult, phoebe: HTMLImageElement | null) {
  const s = saintById(r.top[0])!;
  paintGround(ctx, CARD_W, CARD_H);
  // No frame (owner, 2026-12-17: "take out the double stroke").

  // the quiz, as the headline (Phoebe's name signs the card at the bottom, beside her)
  text(ctx, "Which Episcopal saint are you?", 84, 66, { size: 44, weight: 700, color: WARM });
  text(ctx, "Saints of the feast calendar and witnesses of our time.", 84, 120, { size: 22, color: P.accent });
  // As far from the right edge as from the top (owner: "equal distance from the top and the right side").
  // Big enough to scan off another phone's screen (owner, 2026-12-17: "QR Code is not
  // working still"): at 140px it was about 6mm across on a phone and the reader lost it.
  const qr = 204, qrEdge = 36, qrX = CARD_W - qrEdge - qr, qrY = qrEdge;
  drawQuizQr(ctx, qrX, qrY, qr, P.ink);
  text(ctx, "Scan to take", qrX - 20, qrY + qr / 2 - 30, { size: 22, weight: 600, color: P.accent, align: "right" });
  text(ctx, "the quiz", qrX - 20, qrY + qr / 2 + 2, { size: 22, weight: 600, color: P.accent, align: "right" });

  drawLeaf(ctx, s.id);

  // I am / name / description
  text(ctx, "I am", 392, 200, { size: 25, weight: 500, color: P.accent, track: 0.04 });
  const nm = fitName(ctx, s.name, 510);
  const lh = nm.size * 0.98;
  nm.lines.forEach((ln, i) => text(ctx, ln, 392, 238 + i * lh, { size: nm.size, weight: 700, color: WARM }));
  let dsize = 29;
  let dl = wrap(ctx, s.desc, 510, dsize, 400);
  if (dl.length > 4) { dsize = 26; dl = wrap(ctx, s.desc, 510, dsize, 400); }
  const dy = 238 + nm.lines.length * lh + 24;
  dl.forEach((ln, i) => text(ctx, ln, 392, dy + i * dsize * 1.36, { size: dsize, color: P.soft }));

  // their five biggest traits, as bars — the page's "Your traits" rows
  // Lower, clear of the QR code above (owner: "move the traits down a little").
  const tY = 60;
  text(ctx, "MY TRAITS", 950, 204 + tY, { size: 17, weight: 700, color: P.accent2, track: 0.18 });
  const labelW = Math.max(120, ...r.traits.map((k) => measure(ctx, TRAIT_WORD[k], 24, 600)));
  const barX = 1004 + labelW + 18;
  const barW = CARD_W - 84 - 64 - barX;
  r.traits.forEach((k, i) => {
    const cy = 272 + tY + i * 76;
    ctx.beginPath(); ctx.arc(970, cy, 20, 0, Math.PI * 2); ctx.fillStyle = "rgba(240,237,230,0.1)"; ctx.fill();
    glyph(ctx, k, 970, cy, 22, WARM);
    text(ctx, TRAIT_WORD[k], 1004, cy - 14, { size: 24, weight: 600, color: WARM });
    rr(ctx, barX, cy - 7, barW, 14, 7); ctx.fillStyle = "rgba(240,237,230,0.12)"; ctx.fill();
    const v = Math.max(0.06, Math.min(1, (r.pct[i] ?? 0) / 100));
    rr(ctx, barX, cy - 7, barW * v, 14, 7); ctx.fillStyle = P.bar; ctx.fill();
    text(ctx, `${r.pct[i] ?? 0}%`, CARD_W - 84, cy - 13, { size: 22, weight: 500, color: P.accent, align: "right" });
  });

  // Phoebe, a plain cut-out at the right end of the bottom row — in no box, no arch
  const ph = 134;
  const pw = phoebe ? (phoebe.naturalWidth / phoebe.naturalHeight) * ph : 0;

  // Two runners-up on the picture, though the page lists three (owner, 2026-12-17:
  // "just keep it to two also close toos on the graphic"); set smaller together if
  // their names would reach Phoebe.
  text(ctx, "ALSO CLOSE TO", 84, 652, { size: 17, weight: 700, color: P.accent2, track: 0.18 });
  const others = r.top.slice(1, 3).map((id) => saintById(id)!);
  const rowEnd = CARD_W - 84 - pw - 32;
  let nameSize = 30;
  let gap = 64;
  const colW = (o: (typeof others)[number]) => Math.max(measure(ctx, o.short, nameSize, 600), measure(ctx, o.when, 19, 500));
  const rowW = () => others.reduce((w, o) => w + colW(o), 0) + gap * Math.max(0, others.length - 1);
  while (84 + rowW() > rowEnd && nameSize > 22) { nameSize -= 1; gap = Math.max(40, gap - 3); }
  let ax = 84;
  for (const o of others) {
    text(ctx, o.short, ax, 714 + (30 - nameSize) / 2, { size: nameSize, weight: 600, color: WARM });
    text(ctx, o.when, ax, 752, { size: 19, weight: 500, color: P.accent });
    ax += colW(o) + gap;
  }
  if (phoebe) {
    // Her feet level with the web address (owner, 2026-12-17: "bring the phoebe figure down").
    ctx.drawImage(phoebe, CARD_W - 84 - pw, 846 - ph, pw, ph);
  }
  // Her name beside her, to her left, its last line on the web address's line (owner,
  // 2026-12-17: "bring the phoebe daily prayer title down to the bottom and put it
  // next to the phoebe icon, to the left of it").
  const brandX = CARD_W - 84 - pw - (phoebe ? 24 : 0);
  text(ctx, "Phoebe Daily Prayer", brandX, 774, { size: 35, weight: 700, color: WARM, align: "right" });
  text(ctx, "A prayer app for Episcopalians", brandX, 818, { size: 22, color: P.accent, align: "right" });
  text(ctx, "withphoebe.app/saint-quiz", 84, 816, { size: 23, weight: 700, color: WARM });
}

async function useGround(ground: Ground = "leaf"): Promise<void> {
  G = ground;
  P = PALETTES[ground];
  leafPhoto = ground === "leaf" ? await loadImage(SPLASH_PHOTO) : null;
}

/** Draw the full 3x5 card (1500x900), or — `og` — the 1200x630 link preview with the card inset on flat green. */
export async function drawSaintCard(canvas: HTMLCanvasElement, r: QuizResult, opts: { og?: boolean; ground?: Ground } = {}): Promise<void> {
  await ensureCardFont();
  await useGround(opts.ground);
  const phoebe = await loadImage("/brand/phoebe-character-420.png");
  if (!opts.og) {
    canvas.width = CARD_W; canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    await drawCardAt(ctx, r, phoebe);
    return;
  }
  canvas.width = OG_W; canvas.height = OG_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  paintGround(ctx, OG_W, OG_H);
  const k = OG_H / CARD_H;
  ctx.save();
  ctx.translate((OG_W - CARD_W * k) / 2, 0);
  ctx.scale(k, k);
  await drawCardAt(ctx, r, phoebe);
  ctx.restore();
}

/** The link preview for the quiz itself (no result yet): the headline, the promise, Phoebe. 1200x630. */
export async function drawQuizPromo(canvas: HTMLCanvasElement, opts: { ground?: Ground } = {}): Promise<void> {
  await ensureCardFont();
  await useGround(opts.ground);
  const phoebe = await loadImage("/brand/phoebe-character-420.png");
  canvas.width = OG_W; canvas.height = OG_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  paintGround(ctx, OG_W, OG_H);
  text(ctx, "Phoebe Daily Prayer", 76, 66, { size: 28, weight: 700, color: WARM });
  text(ctx, "A prayer app for Episcopalians", 76, 100, { size: 20, color: P.accent });
  const lines = wrap(ctx, "Which Episcopal saint are you?", 640, 84, 700);
  lines.forEach((ln, i) => text(ctx, ln, 76, 178 + i * 88, { size: 84, weight: 700, color: WARM }));
  const y = 178 + lines.length * 88 + 20;
  text(ctx, "A quiz from the Episcopal Church\u2019s feast calendar.", 76, y, { size: 27, color: P.accent });
  text(ctx, `${QUESTIONS.length} questions \u00b7 ${SAINTS.length} saints \u00b7 free, no sign-up`, 76, y + 46, { size: 27, weight: 600, color: P.soft });
  text(ctx, "withphoebe.app/saint-quiz", 76, OG_H - 96, { size: 26, weight: 700, color: WARM });
  if (phoebe) {
    const ph = 470;
    const pw = (phoebe.naturalWidth / phoebe.naturalHeight) * ph;
    ctx.drawImage(phoebe, OG_W - 76 - pw - 20, OG_H - 60 - ph, pw, ph);
  }
}


/**
 * THE PLAIN QUIZ LINK'S PREVIEW, WHEN AN ADMIN HAS PICKED SOMEONE — an invitation,
 * never a result (owner, 2026-12-19: "if the admins pick, say, 1 to default, don't
 * have it say I was that … Just have it say, which Episcopal saint are you? Take the
 * quiz to find out. You may be Catherine, you might be X saint"). 1200x630: the
 * question, "Take the quiz to find out.", "You might be …" for each person picked
 * (one or two), the address, and the first person's leaf on the right. Drawn in the
 * admin's browser when they pick, and uploaded (pages/admin-saint-quiz.tsx).
 */
export async function drawQuizMightBe(canvas: HTMLCanvasElement, ids: string[], opts: { ground?: Ground } = {}): Promise<void> {
  await ensureCardFont();
  await useGround(opts.ground);
  canvas.width = OG_W; canvas.height = OG_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  paintGround(ctx, OG_W, OG_H);
  const people = ids.map((id) => saintById(id)).filter((s): s is NonNullable<typeof s> => !!s);
  const x = 76, colW = 700;
  text(ctx, "Phoebe Daily Prayer", x, 58, { size: 28, weight: 700, color: WARM });
  text(ctx, "A prayer app for Episcopalians", x, 92, { size: 20, color: P.accent });
  // The longest pair of names must still clear the address: step the sizes down until it does.
  for (const [hs, ns] of [[66, 32], [60, 30], [56, 27]] as const) {
    const head = wrap(ctx, "Which Episcopal saint are you?", colW, hs, 700);
    const names = people.map((s) => wrap(ctx, `You might be ${s.name}.`, colW, ns, 700));
    const nLines = names.reduce((a, l) => a + l.length, 0);
    const bottom = 150 + head.length * (hs + 4) + 14 + 46 + nLines * (ns + 8) + (names.length - 1) * 6;
    if (bottom > OG_H - 104 && hs !== 56) continue;
    let y = 150;
    head.forEach((ln) => { text(ctx, ln, x, y, { size: hs, weight: 700, color: WARM }); y += hs + 4; });
    y += 14;
    text(ctx, "Take the quiz to find out.", x, y, { size: 30, weight: 600, color: P.accent });
    y += 46;
    names.forEach((lines) => {
      lines.forEach((ln) => { text(ctx, ln, x, y, { size: ns, weight: 700, color: P.soft }); y += ns + 8; });
      y += 6;
    });
    break;
  }
  text(ctx, "withphoebe.app/saint-quiz", x, OG_H - 84, { size: 26, weight: 700, color: WARM });
  // The first person's leaf, as on their card, a little larger, centred on the right.
  if (people[0]) {
    const k = 1.08;
    ctx.save();
    ctx.translate(OG_W - 80 - 244 * k, (OG_H - 392 * k) / 2);
    ctx.scale(k, k);
    ctx.translate(-84, -206);
    drawLeaf(ctx, people[0].id);
    ctx.restore();
  }
}

/**
 * THE GROUP INVITE'S LINK PREVIEW — /g/<token> in iMessage, Slack, anywhere.
 * 1200x630, saved as public/og/group.jpg (scripts/og-cards.mjs).
 *
 * Owner, 2026-12-19: "Make a custom social and imessage thumbnail for this,
 * maybe make it look more like the hero cards for learning." So the picture
 * IS a hero card, drawn to the same recipe as the one on the home
 * (PhoebeLessonCard's PhoebeCard in its hero seat): the faint white tint, the
 * sage hairline, the 22px corner scaled up, Phoebe standing on the card's
 * bottom edge at the left, then eyebrow · title · line · green pill.
 *
 * It says nothing about WHICH group: the link's title and description carry
 * that, written per group from the database (app.ts), and a picture that
 * named a group would have to be drawn per group and cached per token.
 */
export async function drawGroupInvite(canvas: HTMLCanvasElement, opts: { ground?: Ground } = {}): Promise<void> {
  await ensureCardFont();
  await useGround(opts.ground);
  const phoebe = await loadImage("/brand/phoebe-character-420.png");
  canvas.width = OG_W; canvas.height = OG_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  paintGround(ctx, OG_W, OG_H);

  // The app's own voice above the card, as on the quiz promo.
  text(ctx, "Phoebe Daily Prayer", 76, 56, { size: 27, weight: 700, color: WARM });
  text(ctx, "A prayer app for Episcopalians", 76, 90, { size: 20, color: P.accent });

  // ── the hero card ──────────────────────────────────────────────────────
  const x = 76, y = 150, w = OG_W - 152, h = 356, r = 42;
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(255,255,255,0.055)";
  ctx.fill();
  ctx.clip();
  // Phoebe stands ON the bottom edge: drawn inside the clip so the card's
  // corner cuts her off exactly as the home's does.
  if (phoebe) {
    const ph = 300;
    const pw = (phoebe.naturalWidth / phoebe.naturalHeight) * ph;
    ctx.drawImage(phoebe, x + 30, y + h - ph, pw, ph);
  }
  ctx.restore();
  // The ring last and un-clipped, so no corner of it is shaved — the same
  // lesson HeroCardShell learned on the home.
  rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(143,175,150,0.30)";
  ctx.stroke();

  const tx = x + 330;
  const tw = w - 330 - 56;
  text(ctx, "DAILY QUIZZES", tx, y + 56, { size: 22, weight: 700, color: P.accent2, track: 0.14 });
  const title = wrap(ctx, "Learn together", tw, 58, 700);
  title.forEach((ln, i) => text(ctx, ln, tx, y + 96 + i * 66, { size: 58, weight: 700, color: WARM }));
  const by = y + 96 + title.length * 66 + 10;
  wrap(ctx, "A short read, then four questions \u2014 on the Sunday readings and the saints.", tw, 26, 400)
    .forEach((ln, i) => text(ctx, ln, tx, by + i * 38, { size: 26, color: "rgba(240,237,230,0.78)" }));

  // The green pill, the card's own call to action.
  const label = "Join the group";
  const pw2 = measure(ctx, label, 27, 700) + 56;
  const py = y + h - 92;
  rr(ctx, tx, py, pw2, 60, 30);
  ctx.fillStyle = "rgba(46,107,64,0.86)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(110,180,130,0.6)";
  ctx.stroke();
  text(ctx, label, tx + 28, py + 16, { size: 27, weight: 700, color: WARM });

  text(ctx, "withphoebe.app", 76, OG_H - 64, { size: 24, weight: 700, color: P.soft });
}

export const monthLong = (m: number) => MONTHS_LONG[m - 1] ?? "";
