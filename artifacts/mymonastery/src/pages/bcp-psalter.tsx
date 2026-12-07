import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { MenuHub } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { boundedFetch } from "@/lib/boundedFetch";
import { isOnline } from "@/lib/offline";
import { useAuth } from "@/hooks/useAuth";

/**
 * THE PSALTER — all 150, searchable.
 *
 * Third and last of the BCP pages moved onto MenuHub (owner, 2026-12-07:
 * "do an audit of the ui, these are not current"). Collects and Prayers went
 * first; this one is a different shape — its content comes from the server,
 * not a bundled file — so the port is the same chrome over a fetch.
 *
 * WHAT CAME OUT. The modal did: it animated in on translateY(40px), and
 * nothing in this app may rise (reference_page_rise_end_snap). A psalm is now
 * the page's second level, reached and left the way a Collects season is, with
 * the back link the only way out and no overlay to mis-tap.
 *
 * STILL ONLINE-ONLY, ON PURPOSE. /api/office/psalter is the whole book at
 * once, which is what makes search across every verse instant; the OFFLINE
 * psalter is the saved deck at /psalms, which the offline registry points at.
 * boundedFetch keeps a no-signal open from sitting on the native HTTP timeout
 * under an empty page (audit, 2026-09-06) — it fails fast so the error shows.
 */

// MenuHub's own values, so a card here and a card there are the same card.
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

type Psalm = {
  number: number;
  title: string;
  bcpRef: string;
  content: string;
};

type PsalmLine = { text: string; indented: boolean };
type PsalmEntry = { number: string; lines: PsalmLine[] };

// Mirrors the parser in bcp-daily-office. Psalms in the seed are stored
// as `<n> <first hemistich> *\n  <second hemistich>` with continuation
// lines indented by two spaces. We split into numbered verses; the
// Psalter as seeded has no Gloria Patri appended (that's only added at
// office-assembly time), so this parser only handles verses.
function parsePsalmContent(content: string): PsalmEntry[] {
  const result: PsalmEntry[] = [];
  const rawLines = content.split("\n");
  let current: PsalmEntry | null = null;
  for (const raw of rawLines) {
    const line = raw.replace(/\s+$/, "");
    if (line === "") continue;
    const verseMatch = line.match(/^(\d+)\s+(.*)$/);
    if (verseMatch) {
      if (current) result.push(current);
      current = { number: verseMatch[1], lines: [{ text: verseMatch[2], indented: false }] };
    } else if (current) {
      const indented = /^\s/.test(raw);
      current.lines.push({ text: line.trim(), indented });
    }
  }
  if (current) result.push(current);
  return result;
}

// First verse as a one-line teaser for the list rows. Takes everything
// before the "2 " verse marker, strips the leading "1 ", drops the
// caesura asterisk, and collapses whitespace so it lays out cleanly.
function firstVerseTeaser(content: string): string {
  const lines = content.split("\n");
  const collected: string[] = [];
  for (const line of lines) {
    if (collected.length > 0 && /^\d+\s/.test(line)) break;
    collected.push(line);
  }
  return collected
    .join(" ")
    .replace(/^\s*\d+\s+/, "")
    .replace(/\s*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function BcpPsalterPage() {
  const { isLoading } = useAuth();
  const { t } = useTranslation();
  const [psalms, setPsalms] = useState<Psalm[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  /**
   * NO SIGN-IN GATE HERE. GuestGate owns route permission (App.tsx) and it
   * ALLOWS this route — the whole /bcp family is in GUEST_ALLOWED_PREFIX and
   * the endpoints behind it answer without a session. A second page-level
   * redirect used to run after that gate and win, throwing a session-less
   * visitor back to the home screen (owner, 2026-09-08: "when you click daily
   * readings ... it just glitches and goes to home", logged out; signed in,
   * `user` was truthy and it never fired, which is why it survived so long).
   * Two gates for one question is the drift this codebase keeps paying for.
   */

  // Eager-fetch the full Psalter once. ~150 psalms; small enough to hold in
  // memory and it lets search run instantly across every verse.
  useEffect(() => {
    let cancelled = false;
    boundedFetch("/api/office/psalter")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: { psalms: Psalm[] }) => {
        if (!cancelled) setPsalms(data.psalms ?? []);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Escape leaves an opened psalm — the back link is the real affordance, but
  // a keyboard reader on the desktop PWA expects this to work.
  useEffect(() => {
    if (open === null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return psalms;
    return psalms.filter(
      (p) =>
        String(p.number) === needle ||
        `psalm ${p.number}`.includes(needle) ||
        p.title.toLowerCase().includes(needle) ||
        p.content.toLowerCase().includes(needle),
    );
  }, [psalms, query]);

  /**
   * A LOGGED-OUT VISITOR IS NOT A LOADING STATE, and OFFLINE IS NOT SIGNED
   * OUT. /api/auth/me cannot be answered without a connection, so holding the
   * page on `!user` blanked every psalm the moment the signal dropped, and
   * held an account-less visitor on a white screen forever. Only the honest
   * wait remains.
   */
  if (isOnline() && isLoading) return null;

  // ── The search field. SIXTEEN PIXELS — below 16 iOS Safari zooms the page
  // the moment it takes focus and never zooms back, leaving the reader
  // scrolled into a corner of the psalter. All three BCP pages carried
  // `text-sm` here until 2026-12-07. ───────────────────────────────────────
  const search = (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("psalter.search_placeholder")}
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

  // ── One psalm, read in full ───────────────────────────────────────────────
  const opened = open === null ? null : psalms.find((p) => p.number === open) ?? null;
  if (opened) {
    return (
      <MenuHub
        title={t("psalter.psalm_n", { n: opened.number })}
        subtitle={`${opened.title} · ${opened.bcpRef}`}
        backLabel={t("psalter.title")}
        onBack={() => setOpen(null)}
        groups={[]}
        headerSlot={
          <div style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "18px 18px 20px" }}>
            <FrostLayers border={CARD_BORDER} />
            <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 14 }}>
              {parsePsalmContent(opened.content).map((v, i) => (
                <div key={i} style={{ display: "flex", gap: 10 }}>
                  <span
                    style={{
                      flex: "0 0 auto", minWidth: 22, color: FAINT, fontSize: 12,
                      fontFamily: FONT, lineHeight: "26px", fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {v.number}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {v.lines.map((ln, li) => (
                      <p
                        key={li}
                        style={{
                          fontSize: 15, lineHeight: "26px", color: "#C8D4C0", margin: 0,
                          paddingLeft: ln.indented ? 20 : 0, fontFamily: SERIF,
                        }}
                      >
                        {ln.text}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p
              style={{
                position: "relative", fontSize: 11, fontStyle: "italic", color: "rgba(143,175,150,0.4)",
                margin: "20px 0 0", paddingTop: 14, borderTop: `1px solid rgba(46,107,64,0.12)`,
              }}
            >
              {t("psalter.modal_footer")}
            </p>
          </div>
        }
      />
    );
  }

  // ── The 150 ───────────────────────────────────────────────────────────────
  const note = (text: string, tone: string) => (
    <p style={{ fontSize: 14, color: tone, fontFamily: FONT, textAlign: "center", padding: "28px 0", margin: 0 }}>
      {text}
    </p>
  );

  return (
    <MenuHub
      title={t("psalter.title")}
      emoji="📜"
      subtitle={t("psalter.subtitle")}
      backLabel="Book of Common Prayer"
      backHref="/menu/bcp"
      headerSlot={
        <div>
          {search}
          {loadError && note(t("psalter.couldnt_load", { error: loadError }), "rgba(218,112,124,0.8)")}
          {!loadError && psalms.length === 0 && note(t("psalter.loading"), "rgba(143,175,150,0.5)")}
          {!loadError && psalms.length > 0 && query.trim() && (
            <p
              style={{
                fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase",
                letterSpacing: "0.14em", margin: "16px 0 0",
              }}
            >
              {t("saints.results_count", { count: filtered.length })}
            </p>
          )}
          {!loadError && psalms.length > 0 && filtered.length === 0 &&
            note(t("psalter.no_results", { query }), "rgba(143,175,150,0.5)")}
        </div>
      }
      groups={[{
        items: filtered.map((p) => ({
          // The number IS this row's glyph — "Psalm 119" wants the 119 where
          // every other hub puts its emoji. Sized to fit three digits in
          // MenuRow's 28px gutter.
          emoji: (
            <span style={{ fontSize: 17, fontWeight: 700, color: SAGE, fontFamily: FONT, fontVariantNumeric: "tabular-nums" }}>
              {p.number}
            </span>
          ),
          label: p.title,
          sub: firstVerseTeaser(p.content),
          onClick: () => setOpen(p.number),
        })),
      }]}
    />
  );
}
