import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { BCP_PRAYERS, localizeBcpPrayer } from "@/lib/bcp-prayers";
import { BCP_COLLECTS, localizeBcpCollect } from "@/lib/bcp-collects";
import { useWitnessPrayers, type WitnessPrayer } from "@/lib/publicWitness";

/**
 * ONE LIBRARY OF PRAYERS — the Book of Common Prayer's prayers, all its
 * collects, and the week's prayers for the world, in a single searchable set.
 *
 * Owner, 2026-12-09: "lets reimagine the prayers page, have it be a database
 * of all bcp prayers, collects, and these prayers, we want it search able."
 *
 * Until now each lived on its own page with its own search box, so looking for
 * a prayer about the sick meant knowing in advance whether the book files it
 * under Prayers or under the Collects of the Church Year — a distinction that
 * matters to the book's editors and to nobody holding a phone.
 *
 * FOUR SOURCES, THREE PLACES THEY COME FROM:
 *   • BCP_PRAYERS       86, bundled, with the Libro de Oración Común Spanish
 *   • BCP_COLLECTS      21 office collects, bundled, likewise translated
 *   • /api/bcp/collects 89 Collects of the Church Year, seeded server-side,
 *                       English only — see pages/bcp-collects for why the two
 *                       collect sources are deliberately separate
 *   • /api/public-witness/prayers  every week of prayers for the world, which
                       the server ingests into its own table rather than
                       reading the publisher per request
 *
 * The first two are the reason search works offline: they are in the bundle,
 * so a phone with no connection still finds 107 of the prayers. The other two
 * simply aren't in the index when they can't be fetched.
 */

export type PrayerSource = "prayer" | "collect" | "witness";

export type PrayerEntry = {
  /** Stable within a session — the row key, and what the reader is opened by. */
  id: string;
  source: PrayerSource;
  /**
   * Which list it browses under: a prayer or a collect. A week's
   * intercessions are PRAYERS — they file into the prayer book's own
   * categories (owner, 2026-12-09: "put them in the categories bellow"),
   * while `source` still says they came from The Episcopal Church, which is
   * how a category page can show them under their own heading.
   */
  shelf: "prayer" | "collect";
  /** The category or season it sits in, as the browse list shows it. */
  group: string;
  title: string;
  text: string;
  /**
   * WHERE IT COMES FROM, for the foot of the reader (owner, 2026-12-09: "make
   * sure on the bottom of the reader it says where it is coming from").
   *
   * Built here rather than at each surface so a prayer found by searching and
   * the same prayer found by browsing are attributed identically.
   */
  provenance: string;
  /**
   * THE PUBLISHER'S OWN PAGE, where there is one — and if there is, that is
   * where the prayer is READ.
   *
   * Owner, 2026-12-10, holding up the Taizé reader: "We want the prayer page
   * to look like this … especially how you need to be able to turn reader
   * view off so its an actual reader." A slide cannot do that half: Standard
   * means handing back the page as its publisher built it, and behind a slide
   * there is no page. So the week's intercessions open episcopalchurch.org in
   * Phoebe's reader — dressed, with Done, aA and Standard — and the prayer is
   * named in the fragment so the reader lands on that one (ecPick in
   * readerJS). The prayer book's own prayers have no page behind them and
   * keep the slide.
   */
  url?: string;
};

type CollectSection = {
  season: string;
  collects: Array<{ key: string; title: string; text: string; bcpReference: string | null }>;
};
export type CollectsPayload = { sections: CollectSection[]; todayKey: string | null };

const BOOK = "The Book of Common Prayer";

/**
 * The Collects of the Church Year, shared by this library and the Collects
 * page so the two never fetch it twice.
 *
 * Keyed on the LOCAL date because `todayKey` comes back with it — the one
 * piece of the answer that goes stale, and only at midnight.
 */
export function collectsQueryKey(localDate: string) {
  return ["/api/bcp/collects", localDate] as const;
}

export function useCollectSections() {
  const localDate = new Date().toLocaleDateString("en-CA");
  return useQuery<CollectsPayload>({
    queryKey: collectsQueryKey(localDate),
    staleTime: 12 * 60 * 60_000,
    // NEVER AN ERROR WHERE A PRAYER SHOULD BE: the bundled prayers and office
    // collects are a complete page on their own, so a failure here is an
    // absence, not a broken screen.
    queryFn: async () =>
      ((await apiRequest("GET", `/api/bcp/collects?date=${encodeURIComponent(localDate)}`)) as CollectsPayload | null)
      ?? { sections: [], todayKey: null },
    retry: 1,
  });
}

/**
 * HOW MUCH OF THE WEEKLY INTERCESSIONS THE LIBRARY HOLDS.
 *
 * Owner, 2026-12-10: weed out the prayers "writen for certian events and times
 * where they are not evergreen."
 *
 * This series is written for the week it is published in, and it says so:
 * "as the U.S. Supreme Court deliberates on challenges to two state and local
 * assault weapons bans", "in the wake of the earthquake", "thanksgiving for
 * peaceful elections". The table goes back to March 2025 — 312 prayers, most
 * of them pegged to a proceeding that has since concluded. Searching the
 * library for "children" should not return an intercession for a vote taken
 * last autumn.
 *
 * THE PRAYER BOOK IS NOT TOUCHED. Owner, 2026-12-10, narrowing this: "only do
 * that for prayers on the episcopal churches website." The book keeps its
 * occasional prayers — a convention, an election, a drought — in the library
 * where they have always been. This cut is for the weekly series alone,
 * because the weekly series is the only one written to a date.
 *
 * So the library shelves the last 8 weeks and leaves the archive on the
 * publisher's page, which is where these are read anyway. This reverses the
 * note on useWitnessPrayers about keeping them "long after the week they were
 * written for": the server still ingests and holds every week — nothing is
 * thrown away — and raising this number brings them straight back.
 */
const WITNESS_WEEKS = 8;

const DAY_MS = 86_400_000;

/** The weeks still current, newest first as the table gives them. */
export function currentWitnessPrayers(prayers: WitnessPrayer[], nowMs: number): WitnessPrayer[] {
  const stamp = (p: WitnessPrayer) => (p.published ? Date.parse(p.published) : NaN);
  const cutoff = nowMs - WITNESS_WEEKS * 7 * DAY_MS;
  const current = prayers.filter((p) => {
    const t = stamp(p);
    return Number.isFinite(t) && t >= cutoff;
  });
  if (current.length) return current;

  // NEVER EMPTY. A stalled ingest, a clock set wrong, or rows that arrived
  // without a date would otherwise take the week's prayers out of the library
  // altogether — and the one surface that matters most, the pause in the
  // office, reads this series. Fall back to the newest week we hold.
  let newest: WitnessPrayer | null = null;
  for (const p of prayers) {
    const t = stamp(p);
    if (Number.isFinite(t) && (!newest || t > stamp(newest))) newest = p;
  }
  if (newest) return prayers.filter((p) => p.week === newest!.week);
  return prayers.slice(0, 3);
}

/** Everything, in one shape. */
export function usePrayerLibrary() {
  const { i18n } = useTranslation();
  const collects = useCollectSections();
  const witness = useWitnessPrayers();
  const lang = i18n.language;

  const entries = useMemo<PrayerEntry[]>(() => {
    const out: PrayerEntry[] = [];

    for (const [i, p] of BCP_PRAYERS.entries()) {
      const loc = localizeBcpPrayer(p, lang);
      out.push({
        id: `prayer_${i}`,
        source: "prayer",
        shelf: "prayer",
        // Grouped and displayed in the localized category, as the page that
        // owned these did — the English string stays the key inside the data.
        group: loc.category,
        title: loc.title,
        text: loc.text,
        provenance: `${BOOK} · Prayers and Thanksgivings · ${loc.category}`,
      });
    }

    for (const s of collects.data?.sections ?? []) {
      for (const c of s.collects) {
        out.push({
          id: c.key,
          source: "collect",
          shelf: "collect",
          group: s.season,
          title: c.title,
          text: c.text,
          provenance: [BOOK, "Collects of the Church Year", c.bcpReference ?? s.season]
            .filter(Boolean).join(" · "),
        });
      }
    }

    for (const [i, c] of BCP_COLLECTS.entries()) {
      const loc = localizeBcpCollect(c, lang);
      out.push({
        id: `office_${i}`,
        source: "collect",
        shelf: "collect",
        group: loc.category,
        title: loc.title,
        text: loc.text,
        provenance: `${BOOK} · ${loc.category}`,
      });
    }

    for (const p of currentWitnessPrayers(witness.data?.prayers ?? [], Date.now())) {
      out.push({
        id: `witness_${p.id}`,
        source: "witness",
        shelf: "prayer",
        // Filed where a reader would look for it, not in a section of its
        // own — see witnessCategory below.
        group: witnessCategory(p.title, p.text),
        title: p.title,
        text: p.text,
        provenance: ["The Episcopal Church \u00b7 Office of Government Relations", p.week]
          .filter(Boolean).join(" \u00b7 "),
        url: witnessPrayerUrl(p),
      });
    }

    return out;
  }, [lang, collects.data, witness.data]);

  return {
    entries,
    /** True only while NOTHING has arrived — the bundle is always there. */
    loading: collects.isLoading && witness.isLoading && entries.length === 0,
    /** The fetched halves, for a page that wants to say what is missing. */
    collectsReady: !collects.isLoading,
    witnessReady: !witness.isLoading,
    todayCollectKey: collects.data?.todayKey ?? null,
  };
}

/**
 * WHICH OF THE PRAYER BOOK'S CATEGORIES A WEEK'S INTERCESSION BELONGS TO.
 *
 * Owner, 2026-12-09: "put them in the categories bellow" — so these do not
 * get a section of their own. Someone looking for a prayer about detention
 * looks under justice, not under a heading named for the week it was
 * written in.
 *
 * Ordered, first match wins, TITLE before body: the publisher titles these
 * precisely ("For the Dignity and Safety of Those in Detention"), and the
 * body of almost any of them mentions the nation, the world and the poor in
 * passing. A prayer that matches nothing is for the world, which is what
 * this series is.
 */
const WITNESS_RULES: Array<[string, RegExp]> = [
  ["Thanksgivings", /\bthanksgiving|giving thanks|we give thanks|we thank you\b/i],
  ["For the Sorrowing", /\bmourn|grief|grieving|bereav|aftermath of|those who have died|lives lost|funeral\b/i],
  ["For the Sick", /\bebola|outbreak|disease|health ?care|illness|medical|hospital|epidemic|pandemic|vaccin|mental health|cancer|opioid|overdose\b/i],
  ["For Social Justice", /\bdetention|detainee|detained|immigrat|immigrant|refugee|asylum|prison|incarcerat|racial|racism|discriminat|human rights|voting|deport|trafficking|gun violence|death penalty\b/i],
  ["For the Poor and Neglected", /\bhunger|hungry|famine|poverty|the poor|housing|homeless|food assistance|living wage|wages|snap benefits|debt\b/i],
  ["For the Environment", /\bclimate|environment|pollut|lead[- ]free|clean water|creation care|emissions|drought|wildfire|conservation\b/i],
  ["For the World", /\bwar\b|ukraine|gaza|sudan|haiti|nations|global|international|peacemak|ceasefire|conflict\b/i],
  ["For the Nation", /\bcongress|senate|legislat|government|federal|election|democracy|supreme court|shutdown|budget|policy ?makers\b/i],
  ["For Vocation and Work", /\bworkers?|labor|employment|jobs|infrastructure|farmers|teachers|first responders\b/i],
  ["For Families", /\bfamil|children|child\b|school|parents|foster\b/i],
  ["For the Church", /\bchurch|congregation|diocese|parish|bishops?\b/i],
];

/**
 * The publisher's page for one week's prayer, opened AT that prayer.
 *
 * `:~:text=` is the web's own scroll-to-text: the browser finds the prayer's
 * heading on their page and starts there, the whole week around it (owner,
 * 2026-12-22: their page as they made it). A browser that can't, or a heading
 * that has since changed, opens the page at the top.
 *
 * `phoebe-prayer` names the same prayer for readerJS's ecPick, which runs only
 * if the publisher is ever put in READER_ON_FOR (BibleWebViewController).
 */
export function witnessPrayerUrl(p: { title: string; weekUrl: string }): string {
  const words = p.title.replace(/[\s.\u2026]+$/, "");
  // A bare "-" has a meaning of its own inside a text directive.
  const at = encodeURIComponent(words).replace(/-/g, "%2D");
  return `${p.weekUrl}#phoebe-prayer=${encodeURIComponent(p.title)}:~:text=${at}`;
}

/**
 * ONE OF THIS WEEK'S PRAYERS FOR THE WORLD — the office's pause offers it.
 *
 * Owner, 2026-12-10: "lets put an intercessions card on the pause slides of
 * offices". The pause stands exactly where the community's intercessions used
 * to hand off, and for a reader without the prayer-request feature it had been
 * a silence with nothing named to pray FOR.
 *
 * ONE PRAYER, NOT THE WEEK. The week is a page of reading; a pause is a
 * moment. So this returns a single intercession, opened in the reader the way
 * the catalogue opens one (witnessPrayerUrl).
 *
 * WHICH ONE ROTATES BY THE DAY. A reader who pauses every morning would
 * otherwise meet the same prayer all week while the others went unread. The
 * day of the month picks among the newest week's, which is stable WITHIN a
 * day — leaving the office and coming back offers the same prayer, not a new
 * one.
 *
 * TWO PAUSE SLIDES READ THIS, and that is the point of its living here: the
 * office renders its own pause (bcp-daily-office) and prayer-mode renders the
 * one reached through the intercessions handoff. They have drifted before.
 */
/**
 * One of the week's prayers as the LIBRARY sees it — same id, same category,
 * same link as the row in the catalogue.
 *
 * The office's pause offers one of these, and a prayer prayed there is a
 * prayer prayed: without this it would open by one spelling of its id and be
 * remembered under another, and "prayed most" would quietly disagree with
 * itself depending on where you had prayed from.
 */
export function witnessPrayerEntry(p: { id: number; title: string; text: string; weekUrl: string }) {
  return {
    id: `witness_${p.id}`,
    title: p.title,
    group: witnessCategory(p.title, p.text),
    source: "witness" as const,
    url: witnessPrayerUrl(p),
  };
}

export function useTodaysWitnessPrayer() {
  const witness = useWitnessPrayers();
  return useMemo(() => {
    const all = witness.data?.prayers ?? [];
    if (all.length === 0) return null;
    // Newest first out of the server, so the first row names the newest week.
    const newest = all.filter((p) => p.week === all[0]!.week);
    if (newest.length === 0) return null;
    return newest[new Date().getDate() % newest.length] ?? null;
  }, [witness.data]);
}

export function witnessCategory(title: string, text: string): string {
  for (const [category, re] of WITNESS_RULES) if (re.test(title)) return category;
  for (const [category, re] of WITNESS_RULES) if (re.test(text)) return category;
  return "For the World";
}

/* ── Searching ─────────────────────────────────────────────────────────── */

/**
 * Lowercase, and WITHOUT ACCENTS.
 *
 * Half of this library is the Libro de Oración Común, and someone typing
 * "oracion" on an English keyboard is looking for "Oración". Stripping marks
 * costs one normalize and means the Spanish is searchable by people who can't
 * easily type it.
 */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export type PrayerHit = { entry: PrayerEntry; score: number };

/**
 * EVERY WORD MUST APPEAR, somewhere in the title, the category or the text.
 *
 * Substring-anywhere on the whole query was what the two old pages did, so
 * "sick travel" found nothing: no prayer contains that phrase, though several
 * are about both. Token-AND finds them, and the ranking below keeps a title
 * match above a body match so "For the Sick" still comes first.
 */
/**
 * HOW MUCH A PRAYER SOMEONE ALREADY PRAYS IS LIFTED IN THE RESULTS.
 *
 * Owner, 2026-12-10: "when you search it should also have some priority to
 * ones they have prayed recently."
 *
 * A MULTIPLIER, NOT A BONUS, and that is the whole design. Added points let a
 * prayer that merely mentions "sick" somewhere in its body overtake one
 * actually called "For the Sick" — the person typed a word and got back a
 * prayer that does not answer it, which reads as the search being broken.
 * Multiplying scales each match within the kind of match it is: a title match
 * you pray weekly rises above a title match you have never opened, and a body
 * match stays below both. The ceiling is +50%, which is under the gap between
 * any two tiers, so nothing here can ever beat a strictly better match.
 *
 * Recency carries more than the count. Praying something twice a day last
 * March says less about what you want now than opening it once on Tuesday.
 */
const DAY = 86_400_000;
export function prayedWeight(row: { count: number; lastAt: number } | undefined, now: number): number {
  if (!row || !row.count) return 1;
  const age = Math.max(0, now - (row.lastAt || 0));
  const recency =
    age <= 7 * DAY ? 0.35 :
    age <= 30 * DAY ? 0.22 :
    age <= 180 * DAY ? 0.12 : 0.06;
  // Six openings is as much as the count is allowed to say; past that it is a
  // habit, not a preference, and recency speaks for it.
  return 1 + recency + Math.min(row.count, 6) * 0.025;
}

export function searchPrayers(
  entries: PrayerEntry[],
  query: string,
  limit = 60,
  /** id → how often and how recently it was opened. Omitted, nothing is lifted. */
  prayed?: Record<string, { count: number; lastAt: number }>,
): PrayerHit[] {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const hits: PrayerHit[] = [];
  const now = Date.now();
  for (const entry of entries) {
    const title = fold(entry.title);
    const group = fold(entry.group);
    const text = fold(entry.text);
    let score = 0;
    let all = true;
    for (const tk of tokens) {
      const inTitle = title.indexOf(tk);
      const inGroup = group.indexOf(tk);
      const inText = text.indexOf(tk);
      if (inTitle < 0 && inGroup < 0 && inText < 0) { all = false; break; }
      // A title match is worth most, and a match at the start of the title
      // most of all — "For the Sick" above a prayer that merely says "sick".
      if (inTitle >= 0) score += inTitle === 0 ? 120 : 80;
      else if (inGroup >= 0) score += 40;
      else score += Math.max(4, 20 - Math.floor(inText / 200));
    }
    if (!all) continue;
    // The whole query as a phrase, when it is one — a tie-break, not a gate.
    if (tokens.length > 1 && title.includes(fold(query).trim())) score += 60;
    if (prayed) score *= prayedWeight(prayed[entry.id], now);
    hits.push({ entry, score });
  }
  return hits
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit);
}

/** The opening words, for the row under a title. */
export function teaser(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const stop = cut.lastIndexOf(" ");
  return `${(stop > 40 ? cut.slice(0, stop) : cut).trimEnd()}…`;
}

export const SOURCE_LABEL: Record<PrayerSource, string> = {
  prayer: "The Book of Common Prayer",
  collect: "Collects",
  // The heading these sit under inside a category, and the badge on a search
  // result (owner: "a section that says Book of Common Prayer and then a
  // section that says Episcopal Church Online").
  witness: "Episcopal Church Online",
};

export const CATEGORY_EMOJI: Record<string, string> = {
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
  // A single glyph: the four-person family sequence renders wider than the
  // row's icon slot and laps over the label.
  "For Families": "🏡",
  "Thanksgivings": "🌾",
  "Personal Prayers": "🕊️",
  "Morning Prayer": "🌅",
  "Evening Prayer": "🌆",
  "Daily Devotions": "🕯️",
  "Other Loved Collects": "📜",
};

export function emojiFor(entry: Pick<PrayerEntry, "group" | "source">): string {
  // A week of prayers for the world is named by its date, so it will never be
  // in the table above — it gets the candle.
  if (entry.source === "witness") return "🕯️";
  return CATEGORY_EMOJI[entry.group] ?? (entry.source === "collect" ? "📜" : "🙏🏽");
}
