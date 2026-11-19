// ─── A lectionary reference, as a reference ─────────────────────────────────
//
// The Daily Office table is transcribed from the printed book, footnote marks
// and all: "Esther 4:4-17*", "Exod. 12:1-14**", "Rom. 8:1-11***". In the book
// those asterisks point at a note at the foot of the page — which verses may be
// omitted, what to read when a feast displaces the day. They are not part of
// the citation, and nothing downstream knows that:
//
//   - the passage lookup's book/locator pattern does not allow them, so
//     "Esther 4:4-17*" found nothing at all;
//   - the read link's parser does the same, so the reading had no way to open;
//   - and the title slide printed the asterisk at the reader (owner,
//     2026-09-23: "on the title slides for the scriptures in any of the
//     slideshows dont have the astixes in there").
//
// Twenty-eight readings carry one, four of them Gospels — among them Easter
// Day's John 1:1-18** and Palm Sunday's John 13:36-38**. So a reader who
// reached one of those met a reading that would not open.
//
// This strips the marks and nothing else: the parenthetical "(1:1-7)" that
// marks optional verses is left alone, because the parsers already understand
// it, and a reference with nothing but a mark is still returned empty-handed
// for the caller to skip.

/** The footnote marks the printed lectionary uses beside a citation. */
const FOOTNOTE_MARKS = /[*†‡]+/g;

/**
 * The citation alone — no footnote marks — for looking a passage up, for
 * building a link to it, and for showing it to the reader.
 */
export function cleanReference(reference: string | null | undefined): string {
  if (!reference) return "";
  return reference
    .replace(FOOTNOTE_MARKS, "")
    // The marks sit tight against the text ("4:4-17*"), but removing one can
    // leave a double space where it stood between words.
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** True when a reference carries a footnote mark — for tests and logging. */
export function hasFootnoteMark(reference: string | null | undefined): boolean {
  return !!reference && FOOTNOTE_MARKS.test(reference);
}

/**
 * A citation with its OPTIONAL verses taken out and the rest still a valid citation.
 *
 * The lectionary brackets verses the reader may leave out, and the office prays the
 * shorter reading, so they are dropped. Dropping them is not the whole job: the
 * verses on either side have to stay separate, and a chapter named only inside the
 * brackets has to carry over. Deleting the brackets outright (or swapping them for a
 * space) ran the two halves together:
 *
 *   "Hab. 1:1-4(5-11)12--2:1" -> "1:1-412--2:1"  -> oremus: "invalid bible reference: 1.1-412-2.1"
 *   "Gen. 19:1-17(18-23)24-29" -> read on to verse 38; "Luke 7:18-28(29-30)31-35" to verse 50
 *   "Col. (3:18--4:1)2-18"    -> chapters 2-18 (the 2-18 are verses of chapter 4)
 *
 * Twenty-five readings in the Daily Office table have brackets with more text after
 * them. Cases, by what comes before the bracket:
 *
 *   a verse     "1:1-4(5-11)12--2:1"       -> "1:1-4, 12--2:1"   (two stretches)
 *   a colon     "13:(1-3)4-13"             -> "13:4-13"          (the chapter stays)
 *   the book    "Col. (3:18--4:1)2-18"     -> "Col. 4:2-18"      (chapter taken from the bracket)
 *               "Luke (1:1-4); 3:1-14"     -> "Luke 3:1-14"      (a following separator goes too)
 *   nothing     "Rom. 8:1-11(12-17)"       -> "Rom. 8:1-11"
 *
 * Dashes are left alone (the callers normalize "--"); footnote marks are not touched
 * (see cleanReference).
 */
export function resolveOptionalVerses(reference: string | null | undefined): string {
  let out = reference ?? "";
  for (let guard = 0; guard < 8; guard++) {
    const m = /\(([^()]*)\)/.exec(out);
    if (!m) break;
    const before = out.slice(0, m.index).replace(/\s+$/, "");
    const inner = m[1] ?? "";
    const after = out.slice(m.index + m[0].length).replace(/^\s+/, "");
    if (!after) {
      out = before.replace(/[;,]\s*$/, "");
    } else if (before.endsWith(":")) {
      out = `${before}${after}`;
    } else if (/\d$/.test(before)) {
      out = /^[;,]/.test(after) ? `${before}${after}` : `${before}, ${after}`;
    } else {
      // At the start, right after the book name.
      const chapters = [...inner.matchAll(/(\d+):\d+/g)].map((x) => x[1]);
      const endChapter = chapters[chapters.length - 1];
      if (/^[;,]/.test(after)) out = `${before} ${after.replace(/^[;,]\s*/, "")}`;
      else if (endChapter && /^\d+(?:-\d+)?(?![\d:])/.test(after)) out = `${before} ${endChapter}:${after}`;
      else out = `${before} ${after}`;
    }
  }
  return out.replace(/\s+([;,])/g, "$1").replace(/\s{2,}/g, " ").trim();
}
