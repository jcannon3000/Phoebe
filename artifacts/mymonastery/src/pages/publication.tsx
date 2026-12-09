/**
 * ONE ISSUE OF A PUBLICATION THAT ARRIVED BY MAIL.
 *
 * Owner, on a parish that sends its bulletin through Constant Contact and
 * never posts it online: "is there any way we can bring that into Phoebe?" —
 * and then, on where it should live: "yes we want it to be a publication".
 *
 * So this is the reader the other publications don't need. A Substack has a
 * page of its own and opens in the in-app browser; an emailed issue has no
 * page anywhere, and this is the only place it can be read.
 *
 * SAME READER AS THE BOOK OF COMMON PRAYER's prayers and collects
 * (components/BcpTextReader) — one frosted card, the text in a column that
 * scales, A− / A+ in the title's corner writing the app-wide officeDisplay
 * size. Owner on that reader: "like you're pulling up the Henry Nouwen
 * devotion ... and where also you could adjust the text size."
 *
 * PARAGRAPHS, NEVER THE EMAIL'S MARKUP. The server stores the text and not the
 * HTML: an email's markup is nested tables and inline styles, and its remote
 * images are a read receipt for whoever sent it. Anyone who wants the designed
 * version is one tap from the publisher's own hosted copy, when they offer one.
 */
import { useEffect, useMemo } from "react";
import { useLocation, useParams } from "wouter";
import { BcpTextReader, BCP_READER_TOKENS } from "@/components/BcpTextReader";
import { usePublicationIssue } from "@/lib/weeklies";
import { usePreviousIssues } from "@/hooks/usePreviousIssues";
import { markInboxRead } from "@/lib/taizeInbox";
import { openExternal } from "@/lib/openExternal";

const { WARM, SAGE, FONT, CARD_BORDER } = BCP_READER_TOKENS;

/** "2026-12-09" → "December 9" — the issue's day, in the app's plain voice. */
function dayLabel(ymd: string | null): string | null {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return null;
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  return `${month} ${d}`;
}

export default function PublicationIssuePage() {
  const params = useParams<{ slug?: string; id?: string }>();
  const [, setLocation] = useLocation();
  const slug = String(params.slug ?? "");
  const idNum = Number(params.id ?? "");
  const id = Number.isInteger(idNum) && idNum > 0 ? idNum : null;

  const { data: issue, isLoading } = usePublicationIssue(slug, id);
  /**
   * The issues before this one, newest first — the same list the native
   * reader's "Previous" menu uses for a Substack, shown here as rows because
   * there is no native reader to hang a menu on.
   */
  const previous = usePreviousIssues(`w:${slug}`, !!slug);

  /**
   * READ ON ARRIVAL, not on the tap that got here.
   *
   * The card and the reflections list both mark an issue read as they open it,
   * which is right for an external page — the app can't see the reading. Here
   * it can, and this also covers the ways in that go through neither: a push
   * deep-link, and a tap on an older issue from inside this page.
   */
  useEffect(() => {
    if (!slug || id == null || !issue) return;
    markInboxRead(`w:${slug}`, `i${id}`);
  }, [slug, id, issue]);

  const day = dayLabel(issue?.received ?? null);
  const paragraphs = useMemo(
    () => (issue?.bodyText ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
    [issue?.bodyText],
  );

  const olderRows = previous
    .filter((p) => !(id != null && p.url.endsWith(`/${id}`)))
    .slice(0, 7)
    .map((p) => ({
      emoji: issue?.publication.emoji || "✉️",
      label: p.title,
      onClick: () => setLocation(p.url),
    }));

  return (
    <BcpTextReader
      title={issue?.subject || (isLoading ? "…" : "This issue")}
      emoji={issue?.publication.emoji || "✉️"}
      subtitle={[issue?.publication.title, day].filter(Boolean).join(" · ") || undefined}
      eyebrow={issue?.publication.subtitle || issue?.publication.title}
      backLabel="Reflections"
      onBack={() => setLocation("/menu/newsletters/weekly")}
      footnote={day ? `Received ${day}` : undefined}
      groups={olderRows.length > 0 ? [{ header: "Earlier issues", items: olderRows }] : []}
    >
      {/* NEVER A BARE null WHILE LOADING ([[reference_blank_screen_bug_class]]):
          the chrome is already correct, so a missing body is one line of text
          inside it rather than a blank screen. */}
      {paragraphs.length === 0 ? (
        <p style={{ fontSize: 16.5, lineHeight: "29px", color: "#C8D4C0", margin: 0 }}>
          {isLoading ? "Opening…" : "This issue hasn't arrived yet."}
        </p>
      ) : (
        paragraphs.map((p, i) => (
          <p
            key={i}
            style={{
              fontSize: 16.5, lineHeight: "29px", color: "#C8D4C0",
              margin: i === 0 ? 0 : "1.15em 0 0", whiteSpace: "pre-line",
            }}
          >
            {p}
          </p>
        ))
      )}
      {/* The publisher's own designed version, when the send carried one. Opens
          in the in-app browser WITHOUT the reader view: we restyle pages whose
          shape we know, and a parish's mailer is not one of them. */}
      {issue?.hostedUrl && (
        <button
          type="button"
          onClick={() => openExternal(issue.hostedUrl!)}
          style={{
            marginTop: 22, width: "100%", borderRadius: 999, padding: "13px 18px",
            background: "rgba(9,26,16,0.55)", border: `1px solid ${CARD_BORDER}`,
            color: WARM, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, cursor: "pointer",
          }}
        >
          Read the original
        </button>
      )}
      {!isLoading && !issue && (
        <p style={{ fontSize: 13, color: SAGE, fontFamily: FONT, margin: "14px 0 0" }}>
          It may have been taken down, or the link may be older than the archive keeps.
        </p>
      )}
    </BcpTextReader>
  );
}
