/**
 * Issues of a publication that arrives by mail.
 *
 * The RSS half of a publication lives in lib/weeklyFeed.ts: a URL, re-read on
 * demand, nothing stored. This is the other half. A parish that sends its
 * bulletin through Constant Contact has no feed to read, so the issues have to
 * be KEPT — what arrived is the only copy there will ever be.
 *
 * Everything here is storage and shape. routes/inbound-email.ts decides
 * whether a message is allowed in; routes/weeklies.ts serves what's here to
 * the same client code that reads feed publications, in the same shape, so the
 * cards, the inbox read-state and the push don't learn a second vocabulary.
 */

import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { randomBytes } from "node:crypto";
import type { WeeklyPost } from "./weeklyFeed";

/** A publication's issues are kept this long, then pruned. */
export const ISSUE_RETENTION_DAYS = 120;

/**
 * How much of one issue we keep.
 *
 * A bulletin with a photo in it can run to megabytes of HTML; what we store is
 * the TEXT, after lib/inboundEmailParse's htmlToText, and 80k of text is a
 * very long newsletter. The cap is here rather than in the route so no caller
 * can forget it.
 */
export const ISSUE_TEXT_MAX = 80_000;

export type StoredIssue = {
  id: number;
  slug: string;
  subject: string;
  hostedUrl: string | null;
  bodyText: string;
  received: string | null;
};

/** The source row behind an inbound address, when there is one. */
export type EmailSource = {
  slug: string;
  title: string;
  senderDomain: string | null;
  enabled: boolean;
};

/**
 * `p-<slug>-<token>` — the local part of the address handed to a publisher.
 *
 * The `p-` prefix keeps publication mail clear of the group addresses, which
 * are `<slug>-<token>`: both are matched in the same route, and a reader of
 * either address should be able to tell what it is.
 */
export function newInboundLocal(slug: string): string {
  return `p-${slug}-${randomBytes(6).toString("hex")}`;
}

/** The source that owns an inbound local part, matched WHOLE. */
export async function sourceForInboundLocal(local: string): Promise<EmailSource | null> {
  const res = await db.execute<{ slug: string; title: string; sender_domain: string | null; enabled: boolean }>(sql`
    SELECT slug, title, sender_domain, enabled FROM weekly_sources
    WHERE kind = 'email' AND inbound_local = ${local.toLowerCase()} LIMIT 1`);
  const r = res.rows[0];
  if (!r) return null;
  return { slug: r.slug, title: r.title, senderDomain: r.sender_domain, enabled: !!r.enabled };
}

/**
 * Keep an issue. Returns the row id, or null when this Message-ID is already
 * held — which is the ordinary case for a provider retry, not an error.
 *
 * `ON CONFLICT DO NOTHING` rather than an upsert: a newsletter is not edited
 * after it is sent, and a second delivery of the same Message-ID carrying
 * different text is likelier to be a replay than a correction.
 */
export async function storeIssue(i: {
  slug: string;
  messageId: string;
  subject: string;
  hostedUrl: string | null;
  bodyText: string;
  fromAddress: string | null;
}): Promise<number | null> {
  const res = await db.execute<{ id: number }>(sql`
    INSERT INTO newsletter_issues (slug, message_id, subject, hosted_url, body_text, from_address)
    VALUES (${i.slug}, ${i.messageId}, ${i.subject.slice(0, 200)}, ${i.hostedUrl},
            ${i.bodyText.slice(0, ISSUE_TEXT_MAX)}, ${i.fromAddress})
    ON CONFLICT (slug, message_id) DO NOTHING
    RETURNING id`);
  return res.rows[0] ? Number(res.rows[0].id) : null;
}

/**
 * The issue id as the inbox sees it.
 *
 * Prefixed because the inbox's read-state keys are strings shared with feed
 * publications, whose ids are URL paths; a bare integer in that namespace is
 * a collision waiting for the first feed whose path is "7".
 */
export const issuePostId = (id: number) => `i${id}`;

/** The numeric id back out of an inbox id — null if it isn't one of ours. */
export function issueIdFromPostId(v: string): number | null {
  const m = /^i(\d{1,12})$/.exec(v.trim());
  return m ? Number(m[1]) : null;
}

/**
 * The in-app path an issue is read at.
 *
 * A feed publication's post URL is the publisher's own page and opens in the
 * in-app browser. An emailed issue has no page — this is a route inside
 * Phoebe, and the client branches on the source's `kind` rather than sniffing
 * the string.
 */
export const issuePath = (slug: string, id: number) => `/publication/${slug}/${id}`;

/**
 * Issues newest first, in the exact shape feedPosts returns.
 *
 * The date is the New York calendar day the issue arrived, not UTC's: a
 * bulletin that lands at 9pm Eastern is dated today, which is what a reader
 * seeing "December 9" expects.
 */
export async function issuePosts(slug: string, limit = 10): Promise<WeeklyPost[]> {
  const res = await db.execute<{ id: number; subject: string; ymd: string | null }>(sql`
    SELECT id, subject, to_char(received_at AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') AS ymd
    FROM newsletter_issues WHERE slug = ${slug}
    ORDER BY received_at DESC LIMIT ${limit}`);
  return res.rows.map((r) => ({
    id: issuePostId(Number(r.id)),
    title: r.subject || "This week's issue",
    url: issuePath(slug, Number(r.id)),
    published: r.ymd ?? null,
  }));
}

/** One issue in full, for the reader. */
export async function issueById(slug: string, id: number): Promise<StoredIssue | null> {
  const res = await db.execute<{ id: number; subject: string; hosted_url: string | null; body_text: string; ymd: string | null }>(sql`
    SELECT id, subject, hosted_url, body_text,
           to_char(received_at AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') AS ymd
    FROM newsletter_issues WHERE slug = ${slug} AND id = ${id} LIMIT 1`);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: Number(r.id), slug, subject: r.subject,
    hostedUrl: r.hosted_url, bodyText: r.body_text, received: r.ymd ?? null,
  };
}

/** Drop one issue — the admin tool's "Remove", for a bad delivery. */
export async function deleteIssue(slug: string, id: number): Promise<void> {
  await db.execute(sql`DELETE FROM newsletter_issues WHERE slug = ${slug} AND id = ${id}`);
}

/**
 * Prune what's older than the retention window.
 *
 * Called from the inbound route after a successful store rather than on a
 * cron: it is the only moment the table grows, it costs one indexed delete,
 * and a cron that silently stops leaves no trace until the disk fills.
 */
export async function pruneOldIssues(slug: string): Promise<void> {
  await db.execute(sql`
    DELETE FROM newsletter_issues
    WHERE slug = ${slug} AND received_at < NOW() - (${ISSUE_RETENTION_DAYS} || ' days')::interval`);
}
