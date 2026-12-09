/**
 * ONE PART OF THE COMING SUNDAY'S BIBLE STUDY, as a reader.
 *
 * Owner, 2026-12-09: "have a section that says study, and then three cards,
 * one that displays each section in a reader."
 *
 * This is where a card lands. Same reader as the Book of Common Prayer's
 * prayers and collects (components/BcpTextReader) — a frosted card, the text
 * in a column that scales, A− / A+ writing the app-wide office size — because
 * this is the same act: reading one piece of text at a length you chose.
 *
 * THE PARTS ARE THE PAGE'S OWN SECTIONS, grouped three ways by the server
 * (lib/bibleStudy there says how). Each part keeps its sections' names as
 * headings inside the reader, so someone working through it aloud with a group
 * can still find "Big Picture" where the printed study has it.
 *
 * The other two parts are rows at the foot, so a group moves Word → Study →
 * Invitation without going back to This Sunday between each.
 */
import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { BcpTextReader, BCP_READER_TOKENS } from "@/components/BcpTextReader";
import { useBibleStudy, type StudyPartKey } from "@/lib/bibleStudy";
import { openExternal } from "@/lib/openExternal";

const { WARM, SAGE, FAINT, FONT, CARD_BORDER } = BCP_READER_TOKENS;

const PART_ORDER: StudyPartKey[] = ["word", "study", "invitation"];
const PART_EMOJI: Record<StudyPartKey, string> = { word: "📖", study: "🔍", invitation: "🕯️" };

export default function BibleStudyPartPage() {
  /**
   * KEYED ON THE QUERY, because changing only the query does not remount
   * ([[reference_query_only_navigation]]) — the three parts are one route, and
   * tapping "Deeper meaning" from inside "The Word" must re-read the part.
   */
  const search = useSearch();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(search);
  const date = params.get("date");
  const wanted = (params.get("part") ?? "word") as StudyPartKey;

  const { data: study, isLoading } = useBibleStudy(date);
  const parts = study?.parts ?? [];
  const part = parts.find((p) => p.key === wanted) ?? parts[0] ?? null;

  const others = useMemo(
    () => PART_ORDER
      .map((k) => parts.find((p) => p.key === k))
      .filter((p): p is NonNullable<typeof p> => !!p && p.key !== part?.key)
      .map((p) => ({
        emoji: PART_EMOJI[p.key],
        label: p.title,
        sub: [p.blurb, p.minutes ? `${p.minutes} min` : null].filter(Boolean).join(" · "),
        onClick: () => setLocation(`/bible-study?part=${p.key}${date ? `&date=${date}` : ""}`),
      })),
    [parts, part?.key, date, setLocation],
  );

  return (
    <BcpTextReader
      key={`${wanted}-${date ?? ""}`}
      title={part?.title ?? (isLoading ? "…" : "Bible study")}
      emoji={PART_EMOJI[part?.key ?? "word"]}
      subtitle={[study?.title?.replace(/^Bible Study:\s*/i, ""), part?.minutes ? `${part.minutes} min` : null]
        .filter(Boolean).join(" · ") || undefined}
      eyebrow={study?.readings ?? undefined}
      backLabel="This Sunday"
      onBack={() => setLocation("/this-sunday")}
      groups={others.length > 0 ? [{ header: "The rest of the study", items: others }] : []}
    >
      {/* NEVER A BLANK SCREEN WHILE LOADING ([[reference_blank_screen_bug_class]]). */}
      {!part ? (
        <p style={{ fontSize: 16.5, lineHeight: "29px", color: "#C8D4C0", margin: 0 }}>
          {isLoading ? "Opening the study…" : "This Sunday's study hasn't been published yet."}
        </p>
      ) : (
        part.sections.map((s, i) => (
          <div key={s.label} style={{ marginTop: i === 0 ? 0 : 26 }}>
            {/* The section's own name, kept so a group can follow the printed
                study. Not shown when the part has only one section and its
                name is the part's — that would be the title twice. */}
            {!(part.sections.length === 1 && s.label.toLowerCase() === part.title.toLowerCase()) && (
              <p style={{
                fontSize: 10.5, fontWeight: 700, color: SAGE, textTransform: "uppercase",
                letterSpacing: "0.14em", margin: "0 0 9px", fontFamily: FONT,
              }}>
                {s.label}{s.minutes ? ` · ${s.minutes} min` : ""}
              </p>
            )}
            <p style={{ fontSize: 16.5, lineHeight: "29px", color: "#C8D4C0", margin: 0, whiteSpace: "pre-line" }}>
              {s.text}
            </p>
          </div>
        ))
      )}

      {/* WHOSE STUDY THIS IS, and a way to the original — it is The Episcopal
          Church's page, written for parish use and offered there as Word and
          PDF downloads, and the reader should always be able to get to it. */}
      {study?.url && (
        <>
          {study.author && (
            <p style={{ fontSize: 13, lineHeight: "22px", color: FAINT, fontFamily: FONT, margin: "26px 0 0" }}>
              {study.author}
            </p>
          )}
          <button
            type="button"
            onClick={() => openExternal(study.url)}
            style={{
              marginTop: 18, width: "100%", borderRadius: 999, padding: "13px 18px",
              background: "rgba(9,26,16,0.55)", border: `1px solid ${CARD_BORDER}`,
              color: WARM, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, cursor: "pointer",
            }}
          >
            Read it on episcopalchurch.org
          </button>
        </>
      )}
    </BcpTextReader>
  );
}
