import { PointedLine } from "@/components/PointedLine";

/**
 * A psalm, rendered the way the Daily Office renders one.
 *
 * ONE copy, shared by every plan page (pages/novena.tsx, pages/reading-plan.tsx).
 * It began as a "minimal port" of bcp-daily-office.tsx's parsePsalmContent
 * inside novena.tsx, and a second plan page would have made a third copy of
 * the same verse/hemistich/Gloria parsing — which is exactly how a psalm ends
 * up reading differently depending on which screen you found it on.
 *
 * The source format is bcp_texts': `<n> first hemistich *` then an indented
 * second hemistich, with the Gloria as a trailing paragraph. The plan routes
 * splice that text in ahead of the day's own body, so a day that names a
 * psalm arrives here as a "Psalm <n>" paragraph followed by the psalm itself.
 *
 * (bcp-daily-office.tsx keeps its own parser: it has slide-splitting and
 * antiphon concerns these pages don't, and prising those apart is a bigger
 * change than this one, which only had to stop the duplication spreading.)
 */

const FONT = "'Space Grotesk', sans-serif";

type PsalmLine = { text: string; indented: boolean };
type PsalmEntry = { kind: "verse"; number: string; lines: PsalmLine[] } | { kind: "doxology"; text: string };

export function parsePsalmContent(content: string): PsalmEntry[] {
  const result: PsalmEntry[] = [];
  const gloriaMatch = content.match(/\n\s*\n?\s*(Glory to the Father[\s\S]+)$/);
  const psalmBody = gloriaMatch ? content.slice(0, content.length - gloriaMatch[1].length).trimEnd() : content;
  const gloria = gloriaMatch ? gloriaMatch[1].trim() : null;
  const rawLines = psalmBody.split("\n");
  let current: { number: string; lines: PsalmLine[] } | null = null;
  for (const raw of rawLines) {
    const line = raw.replace(/\s+$/, "");
    if (line === "") continue;
    const verseMatch = line.match(/^(\d+)\s+(.*)$/);
    if (verseMatch) {
      if (current) result.push({ kind: "verse", ...current });
      current = { number: verseMatch[1]!, lines: [{ text: verseMatch[2]!, indented: false }] };
    } else if (current) {
      const indented = /^\s/.test(raw);
      current.lines.push({ text: line.trim(), indented });
    }
  }
  if (current) result.push({ kind: "verse", ...current });
  if (gloria) result.push({ kind: "doxology", text: gloria });
  return result;
}

/** A "Psalm <n>" paragraph followed by the psalm's own text, as ONE block.
 *  Colours are passed in so the same component can sit on the novena page's
 *  green ground and a reading plan's, rather than hardcoding one page's
 *  palette into shared code. */
export function PlanPsalmBlock({
  psalmNumber,
  content,
  eyebrowColor,
  textColor,
}: {
  psalmNumber: string;
  content: string;
  eyebrowColor: string;
  textColor: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, textAlign: "left", width: "100%" }}>
      <p style={{ color: eyebrowColor, fontFamily: FONT, fontSize: 12, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", margin: "0 0 4px" }}>
        Psalm {psalmNumber}
      </p>
      {parsePsalmContent(content).map((v, i) => (
        v.kind === "verse" ? (
          <div key={i} style={{ display: "flex", gap: 7 }}>
            <span style={{ flex: "0 0 auto", minWidth: 16, color: eyebrowColor, fontSize: 13, fontFamily: FONT, lineHeight: 1.6, paddingTop: 2 }}>
              {v.number}
            </span>
            <div style={{ flex: 1 }}>
              {v.lines.map((ln, li) => (
                <PointedLine
                  key={li}
                  text={ln.text}
                  style={{ fontSize: 17, lineHeight: 1.6, color: textColor, margin: 0, paddingLeft: ln.indented ? 16 : 0, fontFamily: FONT, whiteSpace: "pre-wrap" }}
                />
              ))}
            </div>
          </div>
        ) : (
          <p key={i} style={{ fontSize: 17, lineHeight: 1.6, color: textColor, margin: 0, fontFamily: FONT, whiteSpace: "pre-wrap" }}>{v.text}</p>
        )
      ))}
    </div>
  );
}

/** A day's prose split into blocks: a "Psalm <n>" paragraph immediately
 *  followed by the psalm's text becomes one psalm block (see the splice in
 *  the plan routes); every other paragraph is a paragraph. */
export type PlanBlock = { kind: "psalm"; number: string; content: string } | { kind: "text"; text: string };

export function parsePlanBody(body: string): PlanBlock[] {
  const raw = body.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  const out: PlanBlock[] = [];
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i]!.match(/^Psalm (\d+)$/);
    if (m && raw[i + 1]) {
      out.push({ kind: "psalm", number: m[1]!, content: raw[i + 1]! });
      i++;
    } else {
      out.push({ kind: "text", text: raw[i]! });
    }
  }
  return out;
}
