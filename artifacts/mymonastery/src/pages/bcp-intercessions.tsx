import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MenuHub } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { BCP_PRAYERS, localizeBcpPrayer } from "@/lib/bcp-prayers";
import { BcpTextReader } from "@/components/BcpTextReader";

/**
 * PRAYERS — the Book of Common Prayer's Prayers and Thanksgivings (pp. 810-841).
 *
 * Unlike Collects, nothing was missing here: all 86 are bundled in
 * lib/bcp-prayers.ts, with the Libro de Oración Común Spanish alongside. What
 * was wrong was the LOOK — this page, Collects and the Psalter were built
 * before MenuHub and never moved onto it, so they rendered hand-rolled flat
 * cards on a bare ground while every other hub in the app had the frosted
 * rows, the isolate/--app-dvh backdrop and the whole-pixel type (owner,
 * 2026-12-07: "these are not current").
 *
 * THREE LEVELS, not two (owner, 2026-12-09: "instead of just having a thing
 * where you scroll through all the things, how about you just have a list ...
 * you click on it, then that goes to a slide"). A category used to open into
 * every prayer in it, stacked, which meant scrolling past the ones you did
 * not want to reach the one you did. It opens into their TITLES now, and a
 * title opens the prayer alone, at a size you choose (components/
 * BcpTextReader). Both levels are states of this page — the modal this page
 * once raised animated in on translateY(40px), and nothing here may rise.
 */

// MenuHub's own values, so a card here and a card there are the same card.
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

/**
 * The prayer's opening words, for the row under its title — enough to tell two
 * "For the Parish"es apart without turning the list back into the stack of
 * full texts it replaced.
 */
function teaser(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const stop = cut.lastIndexOf(" ");
  return `${(stop > 40 ? cut.slice(0, stop) : cut).trimEnd()}…`;
}

const CATEGORY_EMOJI: Record<string, string> = {
  "For the Church": "⛪",
  "For the Mission of the Church": "✝️",
  "For the Nation": "🏛️",
  "For the World": "🌍",
  "For the Natural Order": "🌿",
  "For the Poor and Neglected": "🤲🏽",
  "For the Sick": "💊",
  "For the Sorrowing": "💔",
  "For Those in Need": "🕊️",
  "For Social Justice": "⚖️",
  "For the Environment": "🌎",
  "For Cities and Towns": "🏙️",
  "For Vocation and Work": "🛠️",
  "For Families": "👨🏽‍👩🏽‍👧🏽‍👦🏽",
  "Thanksgivings": "🌾",
  "Personal Prayers": "🕊️",
};

type Row = { key: string; group: string; title: string; text: string };

export default function BcpIntercessionsPage() {
  const { i18n, t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  /** The prayer being read, by row key — the third level. */
  const [reading, setReading] = useState<string | null>(null);

  const rows = useMemo<Row[]>(
    () =>
      BCP_PRAYERS.map((p, i) => {
        const loc = localizeBcpPrayer(p, i18n.language);
        // Grouped by the ENGLISH category, displayed in the localized one —
        // the same split lib/bcp-prayers documents, so a language change
        // never reshuffles the groups themselves.
        return { key: `prayer_${i}`, group: loc.category, title: loc.title, text: loc.text };
      }),
    [i18n.language],
  );

  const byGroup = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of rows) m.set(r.group, [...(m.get(r.group) ?? []), r]);
    return m;
  }, [rows]);

  // Category order is the order they first appear in BCP_PRAYERS, which is the
  // book's own order — not alphabetical, which would open on "For Cities".
  const groups = useMemo(() => {
    const seen: string[] = [];
    for (const r of rows) if (!seen.includes(r.group)) seen.push(r.group);
    return seen;
  }, [rows]);

  const q = query.trim().toLowerCase();
  const results = q
    ? rows.filter((r) => r.title.toLowerCase().includes(q) || r.text.toLowerCase().includes(q))
    : [];


  // SIXTEEN PIXELS. Below 16 iOS Safari zooms the page on focus and does not
  // zoom back; this field was 14 (text-sm) until 2026-12-07.
  const search = (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("bcp_intercessions.search_placeholder")}
        style={{
          width: "100%", fontSize: 16, lineHeight: "24px", padding: "11px 38px 11px 16px",
          borderRadius: 14, background: "rgba(9,26,16,0.55)", border: `1px solid ${CARD_BORDER}`,
          color: WARM, fontFamily: FONT, outline: "none",
        }}
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search"
          style={{
            position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
            width: 22, height: 22, borderRadius: 999, border: "none", cursor: "pointer",
            color: SAGE, background: "rgba(200,212,192,0.12)", fontSize: 13, lineHeight: "22px", padding: 0,
          }}
        >
          ✕
        </button>
      )}
    </div>
  );

  /**
   * THE PRAYER ITSELF — reachable from the category list and from a search
   * result, so the row found by searching behaves like the row found by
   * browsing. Back goes where it came from: a search result returns to the
   * search, not to a category the reader never opened.
   */
  const readingRow = reading ? rows.find((r) => r.key === reading) ?? null : null;
  if (readingRow) {
    return (
      <BcpTextReader
        title={readingRow.title}
        emoji={CATEGORY_EMOJI[readingRow.group] ?? "🙏🏽"}
        eyebrow={readingRow.group}
        backLabel={open ?? t("bcp_intercessions.title")}
        onBack={() => setReading(null)}
        text={readingRow.text}
      />
    );
  }

  if (open) {
    const list = byGroup.get(open) ?? [];
    return (
      <MenuHub
        title={open}
        emoji={CATEGORY_EMOJI[open] ?? "🙏🏽"}
        subtitle={t("bcp_intercessions.prayers_count", { count: list.length })}
        backLabel={t("bcp_intercessions.title")}
        onBack={() => setOpen(null)}
        groups={[{
          items: list.map((r) => ({
            emoji: CATEGORY_EMOJI[r.group] ?? "🙏🏽",
            label: r.title,
            // The prayer's own first words, so a title like "For the Parish"
            // is not the only thing to choose by.
            sub: teaser(r.text),
            onClick: () => setReading(r.key),
          })),
        }]}
      />
    );
  }

  return (
    <MenuHub
      title={t("bcp_intercessions.title")}
      emoji="🙏🏽"
      subtitle={t("bcp_intercessions.subtitle")}
      backLabel="Book of Common Prayer"
      backHref="/menu/bcp"
      headerSlot={
        <div>
          {search}
          {q && (
            <div style={{ marginTop: 18 }}>
              {results.length === 0 ? (
                <p style={{ fontSize: 14, color: SAGE, fontFamily: FONT }}>
                  {t("bcp_intercessions.no_results", { query })}
                </p>
              ) : (
                results.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setReading(r.key)}
                    style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "14px 16px", marginBottom: 10, width: "100%", textAlign: "left", cursor: "pointer", border: "none", display: "block" }}
                  >
                    <FrostLayers border={CARD_BORDER} />
                    <span style={{ position: "relative", display: "block" }}>
                      <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 6, fontFamily: FONT }}>
                        {r.group}
                      </span>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: WARM, fontFamily: FONT, lineHeight: "22px" }}>
                        {r.title}
                      </span>
                      <span style={{ display: "block", fontSize: 13, color: "#C8D4C0", fontFamily: FONT, lineHeight: "20px", marginTop: 4 }}>
                        {teaser(r.text)}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      }
      groups={q ? [] : [{
        items: groups.map((g) => ({
          emoji: CATEGORY_EMOJI[g] ?? "🙏🏽",
          label: g,
          sub: t("bcp_intercessions.prayers_count", { count: byGroup.get(g)?.length ?? 0 }),
          onClick: () => setOpen(g),
        })),
      }]}
    />
  );
}
