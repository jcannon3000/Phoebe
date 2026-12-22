import { openExternal } from "@/lib/openExternal";

// Whose recording this is, at the top of the player (owner, 2026-12-22: "do
// like a top pill on any of the podcasts instead of like the faces we're doing,
// and say from and then the source. So from National Cathedral … And if they
// click that, it would go to their website"). It took the place of the pulsing
// portraits of Bishop Budde and Bishop Curry.
//
// `site` is the publisher's OWN home page, not their podcast host: several of
// these feeds link only to podbean or redcircle. A show that is not listed here
// gets no pill, so a new one in SHOWS (api-server routes/podcast.ts) wants a
// line here too.

type Source = { name: string; site: string };

const FORWARD: Source = { name: "Forward Movement", site: "https://forwardmovement.org/" };
const CAC: Source = { name: "Center for Action & Contemplation", site: "https://cac.org/" };
const CATHEDRAL: Source = { name: "National Cathedral", site: "https://cathedral.org/" };
const CHANTED: Source = { name: "The Daily Office Chanted", site: "https://thedailyofficechanted.podbean.com/" };
const CHURCH_OF_ENGLAND: Source = { name: "The Church of England", site: "https://www.churchofengland.org/" };

const SOURCES: Record<string, Source> = {
  "national-cathedral-sermons": CATHEDRAL,
  "nc-crossroads": CATHEDRAL,
  "st-john-divine": { name: "St. John the Divine", site: "https://www.stjohndivine.org/" },
  "st-michael-albuquerque": { name: "St. Michael and All Angels", site: "https://www.stmichaelsabq.org/" },
  "grace-church-nyc": { name: "Grace Church in New York", site: "https://gracechurchnyc.org/" },
  "ssje-sermons": { name: "SSJE", site: "https://www.ssje.org/" },
  "experiencing-jesus": { name: "Diocese of Washington", site: "https://edow.org/" },
  "way-of-love-curry": { name: "The Episcopal Church", site: "https://www.episcopalchurch.org/" },
  "forward-day-by-day": FORWARD,
  "scripture-day-by-day": FORWARD,
  "green-lectionary": { name: "Creation Justice Ministries", site: "https://www.creationjustice.org/" },
  "living-church": { name: "The Living Church", site: "https://livingchurch.org/" },
  "roundtables-on-race": { name: "Diocese of North Carolina", site: "https://www.episdionc.org/" },
  "pray-as-you-go": { name: "Pray As You Go", site: "https://prayasyougo.org/" },
  "abiding-way-lectio": { name: "Abiding Way Ministries", site: "https://www.abidingway.life/" },
  "interior-castle": { name: "Discerning Hearts", site: "https://www.discerninghearts.com/" },
  "cac-everything-belongs": CAC,
  "cac-turning-to-the-mystics": CAC,
  "cac-another-name": CAC,
  "cac-learning-how-to-see": CAC,
  "cac-love-period": CAC,
  "cac-cosmic-we": CAC,
};

/** The offices play one of three recordings under one slug, so the file says whose it is. */
function officeSource(audioUrl: string): Source | null {
  let host = "";
  try { host = new URL(audioUrl).hostname; } catch { return null; }
  if (host.endsWith("podbean.com")) return CHANTED;
  if (host.endsWith("captivate.fm")) return CHURCH_OF_ENGLAND;
  if (host.endsWith("megaphone.fm")) return FORWARD;
  return null;
}

const OFFICE_SLUG = /^(office-(morning|evening|compline)|(morning|evening)-office|compline)$/;

export function podcastSource(showSlug: string, audioUrl: string): Source | null {
  return OFFICE_SLUG.test(showSlug) ? officeSource(audioUrl) : SOURCES[showSlug] ?? null;
}

export function PodcastSourcePill({ showSlug, audioUrl }: { showSlug: string; audioUrl: string }) {
  const source = podcastSource(showSlug, audioUrl);
  if (!source) return null;
  // The longest name still has to fit whole between the chevron and Share on a
  // small phone, so it is set a little smaller rather than cut off.
  const long = source.name.length > 28;
  return (
    <button
      type="button"
      onClick={() => openExternal(source.site, { reader: true })}
      aria-label={`From ${source.name}. Opens their website.`}
      style={{
        minWidth: 0, maxWidth: "100%", minHeight: 34, padding: long ? "7px 12px" : "7px 14px", borderRadius: 999, cursor: "pointer",
        background: "rgba(18,20,18,0.42)", border: "1px solid rgba(255,255,255,0.28)", color: "#FFFFFF",
        backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)",
        fontFamily: "'Space Grotesk', system-ui, sans-serif", fontSize: long ? 11 : 12.5, fontWeight: 600, lineHeight: 1.3,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}
    >
      From {source.name}
    </button>
  );
}
