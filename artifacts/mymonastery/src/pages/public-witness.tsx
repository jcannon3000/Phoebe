/**
 * THE WEEK'S PRAYERS FOR THE WORLD — a list of names, and one prayer at a time.
 *
 * Owner, 2026-12-09, with the Office of Government Relations' page in hand:
 * "then look through all these prayers and consider where we could display
 * them … you might have to do a similar thing of having reader views display
 * portions of the page, like taize".
 *
 * So: three levels, exactly as the Book of Common Prayer's prayers now work
 * (pages/bcp-intercessions, 2026-12-09). This week's prayers listed BY NAME
 * with their opening words underneath; a tap opens the prayer alone in the
 * reader, at the size you chose; earlier weeks sit below, and open the same
 * way. One prayer is a thing you can actually pray — a page of four is a page
 * you scroll.
 *
 * WHAT THESE ARE. Intercessions published weekly by The Episcopal Church,
 * named for what they pray about: people in detention, families after a
 * shooting, an outbreak. The page's own words are carried through rather than
 * paraphrased — "These prayers are not a replacement for action; they are
 * meant to offer space for grounding and discernment" — because that sentence
 * is the frame they are meant to be read in, and Phoebe showing them without
 * it would be Phoebe saying something the publisher didn't.
 *
 * EVERY LEVEL IS A STATE OF THIS PAGE (MenuHub's `onBack`), never a modal:
 * nothing in this app may rise ([[reference_page_rise_end_snap]]).
 */
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { MenuHub } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { BcpTextReader, BCP_READER_TOKENS } from "@/components/BcpTextReader";
import { openExternal } from "@/lib/openExternal";
import { usePublicWitness, useWitnessWeek, weekLabel, openingWords, type WitnessWeek } from "@/lib/publicWitness";

const { WARM, SAGE, FAINT, FONT, CARD_BG, CARD_BORDER } = BCP_READER_TOKENS;

export default function PublicWitnessPage() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = usePublicWitness();
  const weeks = data?.weeks ?? [];
  const thisWeek: WitnessWeek | null = weeks[0] ?? null;

  /** An earlier week being read, by url — null while we are on this week. */
  const [openWeekUrl, setOpenWeekUrl] = useState<string | null>(null);
  const earlier = useWitnessWeek(openWeekUrl);
  const week: WitnessWeek | null = openWeekUrl ? (earlier.data ?? null) : thisWeek;
  const weekBusy = openWeekUrl ? earlier.isLoading : isLoading;

  /** Which prayer is open, by its id within the week. */
  const [openPrayerId, setOpenPrayerId] = useState<string | null>(null);
  const prayer = useMemo(
    () => (week?.prayers ?? []).find((p) => p.id === openPrayerId) ?? null,
    [week, openPrayerId],
  );

  // ── Level three: one prayer ───────────────────────────────────────────────
  if (prayer && week) {
    return (
      <BcpTextReader
        key={prayer.id}
        title={prayer.title}
        emoji="🕯️"
        subtitle={weekLabel(week.title)}
        eyebrow="Prayers for the world"
        backLabel={weekLabel(week.title)}
        onBack={() => setOpenPrayerId(null)}
        text={prayer.text}
        footnote="The Episcopal Church · Office of Government Relations"
      />
    );
  }

  // ── Levels one and two: a week's prayers, listed ──────────────────────────
  const prayerRows = (week?.prayers ?? []).map((p) => ({
    emoji: "🕯️",
    label: p.title,
    sub: openingWords(p.text),
    onClick: () => setOpenPrayerId(p.id),
  }));

  /**
   * EARLIER WEEKS, only while this week is what's showing.
   *
   * Inside an earlier week the list would offer the week you are already in,
   * and "back" would have nothing to go back to — so that level shows its own
   * prayers and nothing else.
   */
  const earlierRows = openWeekUrl
    ? []
    : weeks.slice(1).map((w) => ({
      emoji: "🗓️",
      label: weekLabel(w.title),
      /**
       * NO DATE UNDER THE NAME. The label IS the week ("November 27") and the
       * post's own date is two days earlier — these are posted midweek for the
       * Monday after — so printing both read as a contradiction.
       */
      onClick: () => { setOpenWeekUrl(w.url); setOpenPrayerId(null); },
    }));

  return (
    <MenuHub
      title="Prayers for the world"
      emoji="🕯️"
      subtitle={week ? weekLabel(week.title) : "Prayed each week for the vulnerable among us"}
      backLabel={openWeekUrl ? "This week" : "Pray"}
      onBack={openWeekUrl ? () => setOpenWeekUrl(null) : () => setLocation("/menu/pray")}
      headerSlot={
        <div style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "16px 18px 18px" }}>
          <FrostLayers border={CARD_BORDER} />
          <div style={{ position: "relative" }}>
            {/* THE PUBLISHER'S OWN FRAME, not ours. */}
            <p style={{ fontSize: 14.5, lineHeight: "25px", color: "#C8D4C0", margin: 0 }}>
              {week?.about
                ?? "These prayers are not a replacement for action; they are meant to offer space for grounding and discernment as we seek to bear one another’s burdens in the love and way of Christ."}
            </p>
            <p style={{ fontSize: 12, color: FAINT, fontFamily: FONT, margin: "12px 0 0", lineHeight: 1.6 }}>
              The Episcopal Church · Office of Government Relations. Prayed aloud by the Community of
              Francis and Clare on Mondays.
            </p>
            {(week?.url || data?.hub) && (
              <button
                type="button"
                onClick={() => openExternal(week?.url || data!.hub)}
                style={{
                  marginTop: 14, width: "100%", borderRadius: 999, padding: "11px 16px",
                  background: "rgba(9,26,16,0.55)", border: `1px solid ${CARD_BORDER}`,
                  color: WARM, fontFamily: FONT, fontSize: 13.5, fontWeight: 700, cursor: "pointer",
                }}
              >
                Read it on episcopalchurch.org
              </button>
            )}
            {/* NEVER A BLANK LIST WITH NO WORD ABOUT WHY
                ([[reference_blank_screen_bug_class]]). */}
            {prayerRows.length === 0 && (
              <p style={{ fontSize: 13, color: SAGE, fontFamily: FONT, margin: "14px 0 0", lineHeight: 1.6 }}>
                {weekBusy
                  ? "Finding this week's prayers…"
                  : "This week's prayers aren't up yet. They are usually posted midweek for the Monday after."}
              </p>
            )}
          </div>
        </div>
      }
      groups={[
        ...(prayerRows.length > 0 ? [{ header: "Pray one", items: prayerRows }] : []),
        ...(earlierRows.length > 0 ? [{ header: "Earlier weeks", items: earlierRows }] : []),
      ]}
    />
  );
}
