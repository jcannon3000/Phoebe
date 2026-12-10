import { useMemo, useState } from "react";
import { MenuHub } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { PrayerSlide } from "@/components/PrayerSlide";
import { openExternal } from "@/lib/openExternal";
import { useFeastPrayerSearch, feastCollectUrl } from "@/lib/feastPrayers";
import { recordPrayed, usePrayerHistory, usePrayedIndex, type PrayedRecord } from "@/lib/prayerHistory";
import { sharePrayer } from "@/lib/sharePrayer";
import {
  usePrayerLibrary, searchPrayers, teaser, emojiFor, SOURCE_LABEL,
  type PrayerEntry, type PrayerSource,
} from "@/lib/prayerLibrary";

/**
 * PRAYERS — one searchable library, not three pages.
 *
 * Owner, 2026-12-09: "lets reimagine the prayers page, have it be a database
 * of all bcp prayers, collects, and these prayers, we want it search able."
 *
 * What was here before was the Book of Common Prayer's Prayers and
 * Thanksgivings alone, with its own search box; the collects had another page
 * with another box, and the week's prayers for the world a third. Someone
 * looking for a prayer for the sick had to know which of the three the book's
 * editors had filed it under. Now one field searches all of them — 86 prayers,
 * 110 collects, and every week of intercessions the server has ingested — and
 * the browse list below is three headed groups rather than three pages.
 *
 * A PRAYER OPENS AS A SLIDE (components/PrayerSlide), not as a card on a page
 * with a title: owner, same day, "when you click on any of the prayers it
 * should come up like a slide or like the taize reader". The foot of the slide
 * says where it comes from, which lib/prayerLibrary builds so that the same
 * prayer is attributed identically however it was found.
 *
 * EXCEPT THE ONES WITH A PAGE BEHIND THEM. Owner, 2026-12-10, holding up the
 * Taizé reader: "We want the prayer page to look like this … especially how
 * you need to be able to turn reader view off so its an actual reader."
 * Standard — the toggle that hands back the publisher's page as they built it
 * — is the half a slide cannot do, because behind a slide there is no page.
 * So the week's intercessions from The Episcopal Church open their own post in
 * Phoebe's reader, which is the Taizé model exactly: their page, dressed, with
 * Done, aA and Standard, and the prayer named in the fragment so the reader
 * lands on that one. The prayer book's prayers and collects keep the slide:
 * they are the book's text, and there is no page of anyone's to hand back.
 */

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

/** The two shelves, in the order they are offered. */
/**
 * THE SHARE PILL under a search result that opens a publisher's page.
 *
 * Outside the card's own <button>, never inside it — a button within a button
 * is invalid and, on iOS, unpredictable about which one a tap reaches. The
 * same shape MenuHub gives a row's alternate formats, so the two lists match.
 */
function SharePill({ onShare }: { onShare: () => Promise<boolean> }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: "flex", marginTop: -2, marginBottom: 10, paddingLeft: 4 }}>
      <button
        type="button"
        onClick={async () => {
          if (!(await onShare())) return;
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }}
        className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
        style={{
          background: "rgba(46,107,64,0.14)", border: `1px solid ${CARD_BORDER}`, color: SAGE,
          borderRadius: 999, padding: "6px 13px", fontSize: 12.5, lineHeight: "18px",
          fontWeight: 600, fontFamily: FONT, cursor: "pointer",
        }}
      >
        <span aria-hidden>{copied ? "✓" : "🔗"}</span>
        <span>{copied ? "Link copied" : "Share"}</span>
      </button>
    </div>
  );
}

const SHELF_ORDER: Array<"prayer" | "collect"> = ["prayer", "collect"];
const SHELF_HEADER = { prayer: "Prayers", collect: "Collects" } as const;

export default function PrayersPage() {
  const { entries, loading } = usePrayerLibrary();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);

  /** Groups, keyed source→category, each in the order the data gives them. */
  const groups = useMemo(() => {
    const m = new Map<string, PrayerEntry[]>();
    for (const e of entries) {
      // KEYED ON THE SHELF, not the source: a week's intercession about
      // detention lives in For Social Justice with the prayer book's own,
      // and is told apart inside the category, not before it.
      const key = `${e.shelf}|${e.group}`;
      m.set(key, [...(m.get(key) ?? []), e]);
    }
    return m;
  }, [entries]);

  const groupKeys = useMemo(() => {
    const seen: string[] = [];
    for (const e of entries) {
      const key = `${e.shelf}|${e.group}`;
      if (!seen.includes(key)) seen.push(key);
    }
    return seen;
  }, [entries]);

  const q = query.trim();
  /**
   * WHAT THEY ALREADY PRAY, WEIGHED INTO THE RESULTS (owner, 2026-12-10:
   * "when you search it should also have some priority to ones they have
   * prayed recently"). searchPrayers multiplies rather than adds, so this
   * reorders prayers that match equally well and never promotes a weaker
   * match over a better one — see prayedWeight.
   */
  const prayed = usePrayedIndex();
  const hits = useMemo(() => (q ? searchPrayers(entries, q, 60, prayed) : []), [entries, q, prayed]);
  /**
   * THE LESSER FEASTS' COLLECTS, SEARCHED ON THE SERVER.
   *
   * Owner, 2026-12-10: "we cant display them in phoebe but show them in the
   * reader view, we could have them saved in the backend so when someone
   * searches they would come up." Every other shelf is matched here because
   * Phoebe holds the words; these it does not hold, on purpose — the collects
   * are Forward Movement's to publish. The query goes up and a name, a date
   * and a link come back, so a result can be shown without the prayer being
   * in the app at all.
   */
  const feasts = useFeastPrayerSearch(q);
  const feastHits = q ? feasts.data?.hits ?? [] : [];

  const readingEntry = reading ? entries.find((e) => e.id === reading) ?? null : null;

  /**
   * One door for both lists, so a prayer opens the same way whether it was
   * searched for or browsed to. `back: true` labels the reader's one button
   * "Back" rather than "Done": nothing is completed by reading a prayer.
   */
  const openPrayer = (e: PrayerEntry) => {
    // Counted here, at the one door both lists go through, so the two cards
    // below know what this person actually prays.
    recordPrayed({ id: e.id, title: e.title, group: e.group, source: e.source, ...(e.url ? { url: e.url } : {}) });
    if (e.url) openExternal(e.url, { reader: true, back: true });
    else setReading(e.id);
  };

  /**
   * SENDING ONE ON (owner, 2026-12-10: "Lets have a way people could share
   * prayers from the intercession list").
   *
   * The prayer book's prayers and collects travel as WORDS — Phoebe has them,
   * they are the Church's own, and a prayer you can read offline is one you
   * can send without asking anyone to open a website. The week's
   * intercessions and the lesser feasts' collects travel as a LINK to their
   * publisher, which is the same rule that keeps them on the publisher's page
   * inside the app. lib/sharePrayer is where that split lives.
   */
  const shareEntry = (e: PrayerEntry) =>
    sharePrayer({
      title: e.title,
      ...(e.url ? { url: e.url } : { text: e.text, provenance: e.provenance }),
    }).then((r) => r.copied);

  /**
   * THE TWO CARDS (owner, 2026-12-10: "show a card for the most recent prayer
   * the person prayed, and their most prayed").
   *
   * A library of four hundred prayers is a good thing to search and a poor
   * thing to arrive at. These are the shortcut past the search box for the few
   * prayers someone actually returns to. Nothing shows until there is
   * something to show, so a first visit looks exactly as it did.
   */
  const history = usePrayerHistory();
  const reopen = (r: PrayedRecord) => {
    /**
     * REOPENED THROUGH THE LIBRARY where the library still has it, so the card
     * and the list behave identically — the same slide, the same reader, the
     * same count. The remembered url is the fallback for a prayer the library
     * has not loaded yet (the collects and the week's prayers are fetched),
     * and a prayer with neither is simply not offered: see prayedCard.
     */
    const entry = entries.find((e) => e.id === r.id);
    if (entry) { openPrayer(entry); return; }
    if (r.url) { recordPrayed(r); openExternal(r.url, { reader: true, back: true }); }
  };
  const canReopen = (r: PrayedRecord | null): r is PrayedRecord =>
    !!r && (!!r.url || entries.some((e) => e.id === r.id));

  /**
   * THE PRAYER ITSELF. Back goes where it came from — a prayer reached by
   * searching returns to the search rather than to a category nobody opened.
   */
  if (readingEntry) {
    return (
      <PrayerSlide
        title={readingEntry.title}
        eyebrow={readingEntry.group}
        text={readingEntry.text}
        provenance={readingEntry.provenance}
        backLabel={open ? open.split("|")[1] : q ? "Search" : "Prayers"}
        onBack={() => setReading(null)}
        onShare={() => shareEntry(readingEntry)}
      />
    );
  }

  if (open) {
    const list = groups.get(open) ?? [];
    const label = open.split("|")[1] ?? "Prayers";
    const shelf = (open.split("|")[0] as "prayer" | "collect");
    const row = (e: PrayerEntry) => ({
      emoji: emojiFor(e),
      label: e.title,
      // Its own opening words: half the Book of Common Prayer's prayers are
      // called "For the Parish" or something just as general.
      sub: teaser(e.text),
      onClick: () => openPrayer(e),
      /**
       * A SHARE PILL ONLY WHERE THERE IS NO SLIDE. A prayer book prayer is
       * shared from the prayer itself, where you have just read it and the
       * control sits beside the ⚙. These go out to a publisher's page
       * instead, so the row is the only surface they have — and what they
       * send is that page, which is why the pill says so.
       */
      ...(e.url ? { actions: [{ emoji: "🔗", label: "Share", onClick: () => { void shareEntry(e); } }] } : {}),
    });
    /**
     * TWO SECTIONS IN A CATEGORY (owner, 2026-12-09: "in the category pages
     * have a section that says Book of Common Prayer and then a section that
     * says Episcopal Church Online"). The book first, this week's second;
     * either heading is absent when nothing is under it, so a category with
     * no intercessions looks exactly as it did.
     */
    const fromBook = list.filter((e) => e.source !== "witness");
    const fromChurch = list.filter((e) => e.source === "witness");
    const sections = [
      ...(fromBook.length
        ? [{ header: shelf === "collect" ? "The Book of Common Prayer" : "Book of Common Prayer", items: fromBook.map(row) }]
        : []),
      ...(fromChurch.length
        ? [{ header: "Episcopal Church Online", items: fromChurch.map(row) }]
        : []),
    ];
    return (
      <MenuHub
        title={label}
        emoji={emojiFor({ group: label, source: shelf === "collect" ? "collect" : "prayer" })}
        subtitle={`${list.length} ${list.length === 1 ? "prayer" : "prayers"}`}
        backLabel="Prayers"
        onBack={() => setOpen(null)}
        groups={sections}
      />
    );
  }

  const prayedCard = (r: PrayedRecord, eyebrow: string) => (
    <button
      key={`${eyebrow}-${r.id}`}
      type="button"
      onClick={() => reopen(r)}
      style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "14px 16px", marginBottom: 10, width: "100%", textAlign: "left", cursor: "pointer", border: "none", display: "block" }}
    >
      <FrostLayers border={CARD_BORDER} />
      <span style={{ position: "relative", display: "block" }}>
        <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 6, fontFamily: FONT }}>
          {eyebrow}
        </span>
        <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: WARM, fontFamily: FONT, lineHeight: "22px" }}>
          {emojiFor({ group: r.group, source: r.source })} {r.title}
        </span>
        <span style={{ display: "block", fontSize: 13, color: "#C8D4C0", fontFamily: FONT, lineHeight: "20px", marginTop: 4 }}>
          {r.group}
          {/* The count only once it says something a reader didn't know. */}
          {r.count >= 2 ? ` · prayed ${r.count} times` : ""}
        </span>
      </span>
    </button>
  );

  // SIXTEEN PIXELS. Below 16 iOS Safari zooms the page on focus and does not
  // zoom back ([[reference_mobile_safari_web]]).
  const search = (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search every prayer and collect"
        autoComplete="off"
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

  const browse = SHELF_ORDER.flatMap((shelf) => {
    const keys = groupKeys.filter((k) => k.startsWith(`${shelf}|`));
    if (keys.length === 0) return [];
    return [{
      header: SHELF_HEADER[shelf],
      items: keys.map((k) => {
        const label = k.split("|")[1] ?? "";
        const list = groups.get(k) ?? [];
        return {
          emoji: emojiFor({ group: label, source: shelf === "collect" ? "collect" : "prayer" }),
          label,
          sub: `${list.length} ${list.length === 1 ? "prayer" : "prayers"}`,
          onClick: () => setOpen(k),
        };
      }),
    }];
  });

  // PRAYERS, not "Intercessions" — the name every door into it already uses
  // (both menu rows, and the back pill out of a category), and the truer one
  // since the page stopped being the prayer book's intercessions alone and
  // became the whole library.
  return (
    <MenuHub
      title="Prayers"
      emoji="🙏🏽"
      subtitle={
        loading
          ? "Gathering the library…"
          : `${entries.length} prayers and collects — search by what you need`
      }
      backLabel="Practices"
      backHref="/menu/practices"
      headerSlot={
        <div>
          {search}
          {/* Only on the browse view: while a search is open the results are
              what was asked for, and two cards above them are in the way. */}
          {!q && (canReopen(history.recent) || canReopen(history.mostPrayed)) && (
            <div style={{ marginTop: 18 }}>
              {canReopen(history.recent) && prayedCard(history.recent, "Prayed last")}
              {canReopen(history.mostPrayed) && prayedCard(history.mostPrayed, "Prayed most")}
            </div>
          )}
          {q && (
            <div style={{ marginTop: 18 }}>
              {/* "Nothing" means nothing on EITHER side — the feasts are
                  searched on the server and arrive a beat later, and this
                  line used to sit above them saying they weren't there. */}
              {hits.length === 0 && feastHits.length === 0 ? (
                <p style={{ fontSize: 14, color: SAGE, fontFamily: FONT }}>
                  {feasts.isLoading ? "Searching…" : `Nothing matches “${q}” yet.`}
                </p>
              ) : (
                hits.map(({ entry }) => (
                  <div key={entry.id}>
                  <button
                    type="button"
                    onClick={() => openPrayer(entry)}
                    style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "14px 16px", marginBottom: 10, width: "100%", textAlign: "left", cursor: "pointer", border: "none", display: "block" }}
                  >
                    <FrostLayers border={CARD_BORDER} />
                    <span style={{ position: "relative", display: "block" }}>
                      <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 6, fontFamily: FONT }}>
                        {/* Which of the three it came from, then where in it —
                            so a search result says what it is, not only what
                            it is called. */}
                        {SOURCE_LABEL[entry.source]} · {entry.group}
                      </span>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: WARM, fontFamily: FONT, lineHeight: "22px" }}>
                        {entry.title}
                      </span>
                      <span style={{ display: "block", fontSize: 13, color: "#C8D4C0", fontFamily: FONT, lineHeight: "20px", marginTop: 4 }}>
                        {teaser(entry.text)}
                      </span>
                    </span>
                  </button>
                  {/* Same rule as the category list: the ones with a page
                      behind them have no slide to share from. */}
                  {entry.url && <SharePill onShare={() => shareEntry(entry)} />}
                  </div>
                ))
              )}
              {feastHits.length > 0 && (
                <div style={{ marginTop: hits.length ? 18 : 0 }}>
                  {/* A HEADING OF THEIR OWN, because these do not open like
                      the rest: the row goes out to Forward Movement's page in
                      the reader, cut to the collect, with their permission
                      notice at its foot. The row carries the feast and its
                      day — never the prayer's words, which Phoebe does not
                      have and should not show. */}
                  <p style={{ fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 8px", fontFamily: FONT }}>
                    Lesser Feasts and Fasts
                  </p>
                  {feastHits.map((f) => (
                    <div key={f.slug}>
                    <button
                      type="button"
                      onClick={() => openExternal(feastCollectUrl(f), { reader: true, back: true })}
                      style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "14px 16px", marginBottom: 10, width: "100%", textAlign: "left", cursor: "pointer", border: "none", display: "block" }}
                    >
                      <FrostLayers border={CARD_BORDER} />
                      <span style={{ position: "relative", display: "block" }}>
                        <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 6, fontFamily: FONT }}>
                          Forward Movement{f.when ? ` · ${f.when}` : ""}
                        </span>
                        <span style={{ display: "block", fontSize: 16, fontWeight: 700, color: WARM, fontFamily: FONT, lineHeight: "22px" }}>
                          {f.name}
                        </span>
                        <span style={{ display: "block", fontSize: 13, color: "#C8D4C0", fontFamily: FONT, lineHeight: "20px", marginTop: 4 }}>
                          The collect for this commemoration, on Forward Movement's page
                        </span>
                      </span>
                    </button>
                    {/* The link alone, always — these words are Forward
                        Movement's and Phoebe does not pass them on. */}
                    <SharePill onShare={() => sharePrayer({ title: f.name, url: feastCollectUrl(f) }).then((r) => r.copied)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      }
      groups={q ? [] : browse}
    />
  );
}
