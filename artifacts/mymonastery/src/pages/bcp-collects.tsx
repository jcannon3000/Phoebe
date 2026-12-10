import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MenuHub } from "@/components/MenuHub";
import { PrayerSlide } from "@/components/PrayerSlide";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { BCP_COLLECTS, localizeBcpCollect } from "@/lib/bcp-collects";
import { useCollectSections } from "@/lib/prayerLibrary";

/**
 * COLLECTS — the whole book's worth, not just the office's.
 *
 * This page used to read lib/bcp-collects.ts alone: 21 collects, all of them
 * from the daily office. The Collects of the Church Year — Advent 1 through
 * Proper 29, plus the holy days — were never here, which is what the owner
 * saw on 2026-12-07 ("this does not have all the collects from the BCP").
 *
 * They were never MISSING, though. All 89 have been seeded in bcp_texts since
 * the office was built (api-server seeds/bcpCollects.ts), and the office has
 * prayed from them every day; there was simply no way to list them, because
 * the only read was /office/collect's single-key lookup. GET /api/bcp/collects
 * is that list, and `todayKey` comes back with it so today's collect can sit
 * at the top — resolved by the SAME key the office uses, so this page and the
 * office can never disagree about what today's collect is.
 *
 * TWO SOURCES, ON PURPOSE. The church year comes from the server; the office
 * collects stay bundled, because they are what someone offline reaches for and
 * they carry the Spanish of the Libro de Oración Común. The seeded church-year
 * text is English only, so a Spanish reader sees the office collects in their
 * own language and the propers in English rather than nothing at all.
 *
 * If the fetch fails the page still works — the bundled 21 render and the
 * church-year groups are simply absent, which is where this page stood before.
 */

// MenuHub's own values, so a card here and a card there are the same card.
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

type Row = { key: string; group: string; title: string; text: string; ref: string | null };

/** The collect's opening words, under its title in the list — the same shape
 *  Prayers uses, so the two BCP lists read alike. */
function teaser(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const stop = cut.lastIndexOf(" ");
  return `${(stop > 40 ? cut.slice(0, stop) : cut).trimEnd()}…`;
}
type Section = { season: string; collects: Array<{ key: string; title: string; text: string; bcpReference: string | null }> };

export default function BcpCollectsPage() {
  const { i18n, t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  /** The collect being read, by row key — the third level (owner, 2026-12-09:
   *  "And same thing with the collects"). */
  const [reading, setReading] = useState<string | null>(null);
  /**
   * ONE FETCH for the Collects of the Church Year, shared with the Prayers
   * library (lib/prayerLibrary) — both surfaces read the same cache rather
   * than each pulling 89 collects off the server on arrival.
   */
  const collectsQuery = useCollectSections();
  const sections: Section[] | null = collectsQuery.data?.sections ?? (collectsQuery.isLoading ? null : []);
  const todayKey = collectsQuery.data?.todayKey ?? null;

  /** Every collect, both sources, in one shape. */
  const rows = useMemo<Row[]>(() => {
    const churchYear: Row[] = (sections ?? []).flatMap((s) =>
      s.collects.map((c) => ({ key: c.key, group: s.season, title: c.title, text: c.text, ref: c.bcpReference })),
    );
    const office: Row[] = BCP_COLLECTS.map((c, i) => {
      const loc = localizeBcpCollect(c, i18n.language);
      return { key: `office_${i}`, group: loc.category, title: loc.title, text: loc.text, ref: null };
    });
    return [...churchYear, ...office];
  }, [sections, i18n.language]);

  const byGroup = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of rows) m.set(r.group, [...(m.get(r.group) ?? []), r]);
    return m;
  }, [rows]);

  const churchYearGroups = (sections ?? []).map((s) => s.season);
  const officeGroups = useMemo(() => {
    const seen: string[] = [];
    for (const c of BCP_COLLECTS) {
      const g = localizeBcpCollect(c, i18n.language).category;
      if (!seen.includes(g)) seen.push(g);
    }
    return seen;
  }, [i18n.language]);

  const today = todayKey ? rows.find((r) => r.key === todayKey) ?? null : null;

  const q = query.trim().toLowerCase();
  const results = q
    ? rows.filter((r) => r.title.toLowerCase().includes(q) || r.text.toLowerCase().includes(q))
    : [];

  // ── One prayer, as a card you read rather than a row you tap ──────────────
  const CollectCard = ({ r, eyebrow }: { r: Row; eyebrow?: string }) => (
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
        {r.ref && (
          <p style={{ fontSize: 12, color: FAINT, margin: "10px 0 0" }}>{r.ref}</p>
        )}
      </div>
    </div>
  );

  // The search field is SIXTEEN pixels. Below 16 iOS Safari zooms the page on
  // focus and does not zoom back — this field was 14 (text-sm) on all three
  // BCP pages until 2026-12-07.
  const search = (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("bcp_collects.search_placeholder")}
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

  // ── One collect, read on its own ──────────────────────────────────────────
  const readingRow = reading ? rows.find((r) => r.key === reading) ?? null : null;
  if (readingRow) {
    /**
     * A SLIDE, not a card on a page with a title (owner, 2026-12-09) — and
     * the same slide the Prayers library opens, so a collect found there and
     * the same collect found here are one screen, not two that drift
     * ([[reference_second_renderer_drift]]).
     */
    return (
      <PrayerSlide
        title={readingRow.title}
        eyebrow={readingRow.group}
        text={readingRow.text}
        provenance={["The Book of Common Prayer", readingRow.ref ?? readingRow.group]
          .filter(Boolean).join(" · ")}
        backLabel={open ?? t("bcp_collects.title")}
        onBack={() => setReading(null)}
      />
    );
  }

  // ── A single group, opened: its collects BY NAME ──────────────────────────
  if (open) {
    const list = byGroup.get(open) ?? [];
    return (
      <MenuHub
        title={open}
        emoji="📜"
        subtitle={t("bcp_collects.collects_count", { count: list.length })}
        backLabel={t("bcp_collects.title")}
        onBack={() => setOpen(null)}
        groups={[{
          items: list.map((r) => ({
            emoji: "📜",
            label: r.title,
            sub: teaser(r.text),
            onClick: () => setReading(r.key),
          })),
        }]}
      />
    );
  }

  // ── The list of groups, with today's collect pinned ───────────────────────
  const row = (g: string, emoji: string) => ({
    emoji,
    label: g,
    sub: t("bcp_collects.collects_count", { count: byGroup.get(g)?.length ?? 0 }),
    onClick: () => setOpen(g),
  });

  return (
    <MenuHub
      title={t("bcp_collects.title")}
      emoji="📜"
      subtitle={t("bcp_collects.subtitle")}
      backLabel="Book of Common Prayer"
      backHref="/menu/bcp"
      headerSlot={
        <div>
          {search}
          {q ? (
            <div style={{ marginTop: 18 }}>
              {results.length === 0 ? (
                <p style={{ fontSize: 14, color: SAGE, fontFamily: FONT }}>
                  {t("bcp_collects.no_results", { query })}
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
          ) : (
            /* Today's collect stays in full — it is the one you came for. A
               tap opens it in the reader, so it can be sized like the rest
               (owner, 2026-12-09). */
            today && (
              <div
                style={{ marginTop: 18, cursor: "pointer" }}
                onClick={() => setReading(today.key)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setReading(today.key); } }}
              >
                <CollectCard r={today} eyebrow="Today" />
              </div>
            )
          )}
        </div>
      }
      groups={q ? [] : [
        ...(churchYearGroups.length > 0
          ? [{ header: "The Church Year", items: churchYearGroups.map((g) => row(g, "📅")) }]
          : []),
        { header: "The Daily Office", items: officeGroups.map((g) => row(g, "🕯️")) },
      ]}
    />
  );
}
