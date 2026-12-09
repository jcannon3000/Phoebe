// Inbound email → a group post.
//
// Owner, on a parish that sends its newsletter through Constant Contact and
// never posts it online: "is there any way we can bring that into Phoebe?"
//
// This is that way, and it is deliberately NOT a Constant Contact integration.
// Every list vendor has an API; a parish that moves from Constant Contact to
// Flocknote would break an integration built against one of them, and a rector
// sending from plain Gmail would never have worked at all. An email ADDRESS on
// their existing list works for all of it, and asks the parish for nothing
// beyond adding one subscriber.
//
// ── What has to exist outside this file ──────────────────────────────────────
// This endpoint is the easy half. For mail to actually arrive somebody has to:
//   1. point MX records for a subdomain (in.withphoebe.app) at an inbound
//      provider — Postmark, SendGrid and Mailgun all do inbound parsing;
//   2. point that provider's inbound webhook at POST /api/inbound/email;
//   3. set INBOUND_EMAIL_SECRET and send it as the `x-inbound-secret` HEADER.
//      A `?secret=` query parameter is still accepted for a provider that
//      cannot set headers, but prefer the header: query strings are written
//      to Railway's HTTP logs, to pino-http's logged URL and to any proxy
//      access log along the way, so a long-lived shared secret in one is
//      copied into log storage on every single delivery.
//   4. configure the provider to POST JSON (Postmark) or form-urlencoded
//      (Mailgun). SendGrid's Inbound Parse defaults to multipart/form-data,
//      which nothing in this app parses — see the content-type check below.
// Until then this route is inert rather than broken: it answers 503 and says
// so, which is a truer thing for it to do than to 404.

import { Router, type IRouter, type Request, type Response } from "express";
import { timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, groupsTable, groupMembersTable, groupPostsTable, vcsDailyTable } from "@workspace/db";
import express from "express";
import { readMessage, viewOnlineUrl, htmlToText, senderPassedAuth, multipartFields } from "../lib/inboundEmailParse";
import { sourceForInboundLocal, storeIssue, pruneOldIssues } from "../lib/publicationIssues";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const SECRET = process.env["INBOUND_EMAIL_SECRET"] ?? "";
/** The domain the addresses live on. Only used to parse, never to send. */
const INBOUND_DOMAIN = (process.env["INBOUND_EMAIL_DOMAIN"] ?? "in.withphoebe.app").toLowerCase();

/**
 * THE VCS ADDRESS — one fixed mailbox, not a per-group one.
 *
 * The Visual Commentary on Scripture's "Bible and Art Daily" is an app-wide
 * reflection source available to every user, not a parish's newsletter, so it
 * does not carry a group token. It is matched on the local part alone.
 *
 * Because it has no token, the SENDER CHECK below is the only thing standing
 * between this mailbox and anyone who learns the address — and what they would
 * be injecting is a URL that Phoebe then sends readers to. So it is gated on
 * the sending DOMAIN plus the provider's own SPF/DKIM verdict, never on the
 * From: header alone.
 */
const VCS_LOCAL = (process.env["VCS_INBOUND_LOCAL"] ?? "vcs").toLowerCase();
const VCS_SENDER_DOMAIN = (process.env["VCS_SENDER_DOMAIN"] ?? "thevcs.org").toLowerCase();

/**
 * The commentary link inside a VCS newsletter.
 *
 * Takes the first thevcs.org link that is not obviously furniture. The
 * exclusions matter: a newsletter's first link is nearly always "view online"
 * or a logo pointing at the homepage, and unsubscribe/preferences links sit in
 * every one of them. Sending a reader to an unsubscribe URL would be worse
 * than sending them nowhere.
 */
export function vcsCommentaryLink(html: string, text: string): string | null {
  const hay = `${html}\n${text}`;
  const urls = hay.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
  const skip = /(unsubscribe|preferences|optout|opt-out|view.?online|viewonline|email.?preferences|privacy|donate|twitter|facebook|instagram|mailchi\.mp\/[^/]*\/?$)/i;
  for (const raw of urls) {
    const u = raw.replace(/[.,;:)\]]+$/, "");
    if (!/^https?:\/\/(www\.)?thevcs\.org\//i.test(u)) continue;
    if (skip.test(u)) continue;
    // The bare index is where we already fall back to; it is not an appointment.
    if (/^https?:\/\/(www\.)?thevcs\.org\/?$/i.test(u)) continue;
    if (/^https?:\/\/(www\.)?thevcs\.org\/bible-and-art-daily\/?$/i.test(u)) continue;
    return u;
  }
  return null;
}

/** `<slug>-<token>@<domain>` — the address a parish adds to its list. */
export function inboundAddressFor(slug: string, token: string | null): string | null {
  return token ? `${slug}-${token}@${INBOUND_DOMAIN}` : null;
}

/**
 * A PUBLICATION's address, from the local part stored on its source row.
 *
 * Kept here rather than in routes/weeklies.ts so the inbound domain has one
 * definition: the address shown to an admin and the address matched on arrival
 * must agree, and they are read by different files.
 */
export function publicationAddress(local: string | null): string | null {
  return local ? `${local}@${INBOUND_DOMAIN}` : null;
}

function secretOk(given: unknown): boolean {
  if (!SECRET) return false;
  const a = Buffer.from(String(given ?? ""));
  const b = Buffer.from(SECRET);
  if (a.length !== b.length) return false;
  try { return timingSafeEqual(a, b); } catch { return false; }
}

/**
 * POST /api/inbound/email?secret=… — one message from the inbound provider.
 *
 * Always answers 200 once the secret checks out, even when the message is
 * dropped. A provider that gets an error retries, and retrying a message we
 * have deliberately refused just fills their queue; the body says what
 * happened for anyone reading the webhook log.
 */
/**
 * A multipart body as a Buffer, so this route can read what app.ts can't.
 *
 * express.json and express.urlencoded both ignore a content-type they don't
 * own, which is why the stream is still unread by the time it gets here.
 * Scoped to this one route deliberately: a global multipart parser is an
 * invitation to every other endpoint.
 */
const rawMultipart = express.raw({ type: "multipart/form-data", limit: "25mb" });

router.post("/inbound/email", rawMultipart, async (req: Request, res: Response): Promise<void> => {
  if (!SECRET) {
    res.status(503).json({ error: "inbound_not_configured", detail: "INBOUND_EMAIL_SECRET is unset" });
    return;
  }
  // Header FIRST — see the note at the top on why a query-string secret ends
  // up in log storage. The query form stays as a fallback, not a default.
  if (!secretOk(req.headers["x-inbound-secret"] ?? req.query["secret"])) {
    res.status(401).json({ error: "bad_secret" });
    return;
  }

  /**
   * A BODY WE CAN ACTUALLY READ.
   *
   * app.ts mounts express.json and express.urlencoded and nothing else, so a
   * multipart/form-data POST used to arrive here as `{}`. That fell through to
   * "no_sender_or_recipient" with a 200, which tells the provider the delivery
   * SUCCEEDED: no retry, no error, no trace, and a parish's newsletter
   * silently going nowhere for as long as it takes someone to notice.
   *
   * Multipart is now PARSED rather than refused, because it isn't an edge
   * case: Mailgun's route forwarding switches to it the moment a message
   * carries an attachment, and a bulletin with the week's PDF attached is the
   * ordinary shape of this feature's mail. `multipartFields` reads the named
   * text fields and skips the attachments.
   */
  const ctype = String(req.headers["content-type"] ?? "");
  let payload = (req.body ?? {}) as Record<string, unknown>;
  if (/multipart\/form-data/i.test(ctype)) {
    if (!Buffer.isBuffer(req.body)) {
      logger.warn({ ctype }, "inbound email: multipart body did not reach the raw parser");
      res.status(415).json({ error: "unsupported_content_type", detail: "Multipart body was not buffered." });
      return;
    }
    payload = multipartFields(req.body, ctype);
    if (Object.keys(payload).length === 0) {
      logger.warn({ ctype, bytes: req.body.length }, "inbound email: multipart body had no readable fields");
      res.status(415).json({ error: "unsupported_content_type", detail: "No readable fields in that multipart body." });
      return;
    }
  }

  const msg = readMessage(payload);
  if (!msg.from || msg.recipients.length === 0) {
    res.json({ ok: false, reason: "no_sender_or_recipient" });
    return;
  }

  // Which group was this addressed to? The token is the secret half, so a
  // guessed slug alone reaches nothing.
  const local = msg.recipients
    .filter((r) => r.endsWith(`@${INBOUND_DOMAIN}`))
    .map((r) => r.slice(0, r.lastIndexOf("@")));
  /**
   * THE VCS DAILY, before the group lookup — it is not a group at all.
   *
   * See routes/vcs.ts: thevcs.org 403s server-side requests, so this mailbox
   * is the only way Phoebe can learn the day's appointed commentary.
   */
  if (local.includes(VCS_LOCAL)) {
    // Domain first, then the provider's cryptographic verdict. `From:` is not
    // authenticated by SMTP, so the domain check alone would let anyone who
    // knows the address point every reader at a URL of their choosing.
    const fromDomain = msg.from.slice(msg.from.lastIndexOf("@") + 1).toLowerCase();
    if (fromDomain !== VCS_SENDER_DOMAIN && !fromDomain.endsWith(`.${VCS_SENDER_DOMAIN}`)) {
      logger.warn({ from: msg.from }, "vcs inbound rejected: wrong sender domain");
      res.json({ ok: false, reason: "vcs_sender_domain" }); return;
    }
    const verdict = senderPassedAuth(payload, msg.from);
    const allowUnverified = process.env["INBOUND_ALLOW_UNVERIFIED"] === "1";
    if (verdict !== true && !allowUnverified) {
      logger.warn({ from: msg.from, verdict }, "vcs inbound rejected: unverified sender");
      res.json({ ok: false, reason: "vcs_sender_unverified" }); return;
    }
    const link = vcsCommentaryLink(msg.html, msg.text);
    if (!link) {
      // Do NOT invent one. A wrong link is worse than yesterday's commentary
      // staying up, because the reader has no way to tell it is wrong.
      logger.warn({ subject: msg.subject }, "vcs inbound: no commentary link found");
      res.json({ ok: false, reason: "vcs_no_link" }); return;
    }
    const now = new Date();
    const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    // Upsert: providers retry, and a corrected re-send should win rather than
    // collide on the unique index and 500 back at them.
    await db.insert(vcsDailyTable)
      .values({ ymd, url: link, title: msg.subject || null, sourceSubject: msg.subject || null })
      .onConflictDoUpdate({
        target: vcsDailyTable.ymd,
        set: { url: link, title: msg.subject || null, sourceSubject: msg.subject || null },
      });
    logger.info({ ymd, link }, "vcs daily commentary stored");
    res.json({ ok: true, kind: "vcs", ymd, url: link });
    return;
  }

  /**
   * ── A PUBLICATION'S ISSUE ────────────────────────────────────────────────
   *
   * Owner: "yes we want it to be a publication". A parish or a diocese adds
   * `p-<slug>-<token>@<domain>` to its mailing list, and each send becomes an
   * issue readers can follow and read inside Phoebe.
   *
   * Matched BEFORE the group branch and on the WHOLE local part. The group
   * branch takes everything after the last hyphen as a token, which a slug
   * containing hyphens would confuse; `p-` makes the two kinds of address
   * tell themselves apart, and the exact match means a publication's mail can
   * never resolve to a group's archive or the reverse.
   */
  const pubLocal = local.find((l) => l.startsWith("p-"));
  if (pubLocal) {
    const src = await sourceForInboundLocal(pubLocal);
    if (!src) { res.json({ ok: false, reason: "unknown_publication" }); return; }
    if (!src.enabled) { res.json({ ok: false, reason: "publication_disabled" }); return; }

    /**
     * THE SENDING DOMAIN, THEN THE PROVIDER'S VERDICT — the same two checks
     * the VCS mailbox makes, and for the same reason.
     *
     * An inbound address is a public write endpoint, and what it writes is
     * displayed to every follower of that publication as the publication's
     * own words. `From:` is not authenticated by SMTP, so the domain match
     * alone establishes only that someone CLAIMS to be the parish; the
     * cryptographic verdict is what makes it true. A source with no sending
     * domain recorded accepts nothing: see routes/weeklies.ts, where the
     * admin form requires one.
     */
    const fromDomain = msg.from.slice(msg.from.lastIndexOf("@") + 1).toLowerCase();
    const allowed = (src.senderDomain ?? "").toLowerCase();
    if (!allowed || (fromDomain !== allowed && !fromDomain.endsWith(`.${allowed}`))) {
      logger.warn({ slug: src.slug, from: msg.from }, "publication inbound refused: wrong sender domain");
      res.json({ ok: false, reason: "publication_sender_domain" }); return;
    }
    const pubAuthed = senderPassedAuth(payload, msg.from);
    if (pubAuthed === false || (pubAuthed === null && process.env["INBOUND_ALLOW_UNVERIFIED"] !== "1")) {
      logger.warn({ slug: src.slug, from: msg.from, pubAuthed }, "publication inbound refused: sender not cryptographically verified");
      res.json({ ok: false, reason: "publication_sender_unverified" }); return;
    }

    /**
     * WHAT GETS KEPT: the text, and the publisher's hosted version when they
     * offer one.
     *
     * Not the HTML. An email's markup is tables, inline styles and remote
     * images, and a remote image is a read receipt for whoever sent it — so
     * the reader in the app renders paragraphs, and anyone who wants the
     * designed version is one tap from the publisher's own page.
     */
    const body = msg.text || htmlToText(msg.html);
    if (!body.trim()) {
      logger.warn({ slug: src.slug, subject: msg.subject }, "publication inbound: nothing to read");
      res.json({ ok: false, reason: "publication_empty" }); return;
    }
    const id = await storeIssue({
      slug: src.slug,
      messageId: msg.messageId,
      subject: msg.subject || src.title,
      hostedUrl: viewOnlineUrl(msg.html),
      bodyText: body,
      fromAddress: msg.from,
    });
    if (id == null) {
      // The ordinary shape of a provider retry, not a problem.
      logger.info({ slug: src.slug, messageId: msg.messageId }, "publication inbound: already held");
      res.json({ ok: true, kind: "publication", slug: src.slug, duplicate: true });
      return;
    }
    await pruneOldIssues(src.slug);
    logger.info({ slug: src.slug, id, subject: msg.subject }, "publication issue stored");
    res.json({ ok: true, kind: "publication", slug: src.slug, id });
    return;
  }

  const token = local.map((l) => l.slice(l.lastIndexOf("-") + 1)).find((t) => t.length >= 8);
  if (!token) { res.json({ ok: false, reason: "no_group_token" }); return; }

  const [group] = await db.select({ id: groupsTable.id, name: groupsTable.name })
    .from(groupsTable)
    .where(eq(groupsTable.inboundToken, token))
    .limit(1);
  if (!group) { res.json({ ok: false, reason: "unknown_group" }); return; }

  /**
   * THE SENDER MUST BE AN ADMIN OF THAT GROUP.
   *
   * An inbound address is a public write endpoint: anyone who learns it could
   * otherwise post to a congregation. The token stops a guess; this stops a
   * leak. Matched on the membership email, which is what the parish already
   * sends from.
   */
  const admins = await db.select({ email: groupMembersTable.email, role: groupMembersTable.role, name: groupMembersTable.name })
    .from(groupMembersTable)
    .where(and(eq(groupMembersTable.groupId, group.id), isNotNull(groupMembersTable.joinedAt)));
  const sender = admins.find((m) =>
    m.email.toLowerCase() === msg.from && (m.role === "admin" || m.role === "hidden_admin"));
  if (!sender) { res.json({ ok: false, reason: "sender_not_an_admin" }); return; }

  /**
   * …AND THE FROM: HEADER MUST HAVE BEEN VERIFIED BY THE PROVIDER.
   *
   * The check above compares a header the sender chose. `From:` is not
   * authenticated by SMTP — anyone can write the rector's address in it — so
   * on its own it establishes only that someone CLAIMS to be an admin. That
   * left a congregation-wide phishing primitive: one email with a forged
   * From, and a link post goes to every member's inbox with the rector's name
   * on the card, opened in a browser by a tap.
   *
   * So we require the provider's own SPF/DKIM/DMARC verdict to say the domain
   * really sent it. Postmark, SendGrid and Mailgun all supply this; the shape
   * differs, `senderPassedAuth` normalises it.
   *
   * STRICT BY DEFAULT: a payload carrying no verdict at all is refused rather
   * than trusted, because "no verdict" is what an attacker posting straight to
   * the webhook produces. A provider that genuinely can't supply one needs
   * INBOUND_ALLOW_UNVERIFIED=1 set deliberately, with the risk understood.
   */
  const authed = senderPassedAuth(payload, msg.from);
  if (authed === false || (authed === null && process.env["INBOUND_ALLOW_UNVERIFIED"] !== "1")) {
    logger.warn({ groupId: group.id, from: msg.from, authed }, "inbound email refused: sender not cryptographically verified");
    res.json({ ok: false, reason: "sender_not_verified" }); return;
  }

  const title = (msg.subject || "A note from your group").slice(0, 140);
  const hosted = viewOnlineUrl(msg.html);
  const text = msg.text || htmlToText(msg.html);
  if (!hosted && !text) { res.json({ ok: false, reason: "empty_message" }); return; }

  const now = new Date();
  await db.insert(groupPostsTable).values({
    groupId: group.id,
    authorUserId: null,
    authorName: sender.name ?? null,
    title,
    // A hosted version is a LINK POST — the publisher's own page, opened in
    // the in-app browser. Otherwise the message itself is the post.
    body: hosted ? "" : text.slice(0, 20000),
    url: hosted,
    // A week either way: this is a newsletter, and a newsletter is stale in a
    // way a written reflection isn't.
    expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    publishedAt: now,
  });

  res.json({ ok: true, group: group.name, kind: hosted ? "link" : "text" });
});

export default router;
