import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MenuHub } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { BCP_PRAYERS, localizeBcpPrayer } from "@/lib/bcp-prayers";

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
 * The prayer is the page, so a category opens into its prayers in full rather
 * than a list of titles that each need another tap. That also retires the
 * modal this page used to raise, which animated in on translateY(40px) —
 * nothing here may rise.
 */

// MenuHub's own values, so a card here and a card there are the same card.
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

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

  const PrayerCard = ({ r, eyebrow }: { r: Row; eyebrow?: string }) => (
    <div style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "16px 18px", marginBottom: 12 }}>
      <FrostLayers border={CARD_BORDER} />
      <div style={{ position: "relative" }}>
        {eyebrow && (
          <p style={{ fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 6px" }}>
            {eyebrow}
          </p>
        )}
        <h2 style={{ fontSize: 17, fontWeight: 700, color: WARM, fontFamily: FONT, margin: "0 0 8px", lineHeight: "24px" }}>
          {r.title}
        </h2>
        <p style={{ fontSize: 15, lineHeight: "26px", color: "#C8D4C0", margin: 0, whiteSpace: "pre-line" }}>{r.text}</p>
      </div>
    </div>
  );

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

  if (open) {
    const list = byGroup.get(open) ?? [];
    return (
      <MenuHub
        title={open}
        emoji={CATEGORY_EMOJI[open] ?? "🙏🏽"}
        subtitle={t("bcp_intercessions.prayers_count", { count: list.length })}
        backLabel={t("bcp_intercessions.title")}
        onBack={() => setOpen(null)}
        groups={[]}
        headerSlot={<div>{list.map((r) => <PrayerCard key={r.key} r={r} />)}</div>}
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
                results.map((r) => <PrayerCard key={r.key} r={r} eyebrow={r.group} />)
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
