import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { isSuperAdminUser } from "../lib/superAdmin";
import { feedPosts, resolveLink, slugFor, proposeCopy, type WeeklyPost } from "../lib/weeklyFeed";
import { issuePosts, issueById, deleteIssue, newInboundLocal } from "../lib/publicationIssues";
import { publicationAddress } from "./inbound-email";
import { asHomily, sermonPosts } from "../lib/sermonWeeklies";

/**
 * PUBLICATIONS — any Substack an admin pastes in, and any newsletter that
 * arrives by mail (see lib/weeklyFeed.ts and lib/publicationIssues.ts for the
 * owner's two asks).
 *
 * Subscriptions live in their own table, NOT in the home layout: the layout is
 * a fixed allowlist on the server (cleanHomeLayout strips unknown keys and
 * backfills known ones) and the customizer hides keys it doesn't recognise on
 * every save — a dynamic key would be stripped or switched off by machinery
 * that has bitten this codebase repeatedly. One table, read by the Newsletters
 * page, the home card, the customizer's reflections step and the push.
 *
 * TWO KINDS, ONE SHAPE. A `feed` source is an RSS URL re-read on demand; an
 * `email` source has an inbound address and stored issues. Everything below
 * resolves them through `postsForSource`, so every client surface sees the
 * same post shape and no caller has to know which kind it is holding.
 */

const router: IRouter = Router();

function uid(req: Request): number | null {
  const u = req.user as { id?: number } | undefined;
  return typeof u?.id === "number" ? u.id : null;
}

/**
 * THREE KINDS, ONE SHAPE. `podcast` is a sermon show from the podcast
 * registry offered as a weekly (lib/sermonWeeklies, owner 2026-12-18) — its
 * posts are episodes and its urls are paths into this app, so the card opens
 * the show page with the sermon cued instead of leaving for a publisher.
 */
export type WeeklySourceKind = "feed" | "email" | "podcast";

export type WeeklySource = {
  slug: string; siteUrl: string; feedUrl: string;
  title: string; subtitle: string; description: string; emoji: string; enabled: boolean;
  kind: WeeklySourceKind;
};

/**
 * The admin-only half of a source.
 *
 * `inboundAddress` is a WRITE CREDENTIAL — anyone holding it can put text in
 * front of that publication's readers, subject only to the sender-domain
 * check. It is never part of the public list; see routes/groups.ts for the
 * same lesson learned about `inviteToken`.
 */
export type WeeklySourceAdmin = WeeklySource & {
  inboundAddress: string | null;
  senderDomain: string | null;
  authorizedNote: string | null;
};

type Row = {
  slug: string; site_url: string; feed_url: string; title: string; subtitle: string;
  description: string; emoji: string; enabled: boolean; kind: string;
  inbound_local?: string | null; sender_domain?: string | null; authorized_note?: string | null;
};

const toSource = (r: Row): WeeklySource => ({
  slug: r.slug, siteUrl: r.site_url, feedUrl: r.feed_url, title: r.title, subtitle: r.subtitle,
  description: r.description, emoji: r.emoji || "📰", enabled: !!r.enabled,
  kind: r.kind === "email" ? "email" : r.kind === "podcast" ? "podcast" : "feed",
});

const toAdminSource = (r: Row): WeeklySourceAdmin => ({
  ...toSource(r),
  inboundAddress: publicationAddress(r.inbound_local ?? null),
  senderDomain: r.sender_domain ?? null,
  authorizedNote: r.authorized_note ?? null,
});

export async function listWeeklySources(all = false): Promise<WeeklySource[]> {
  const res = await db.execute<Row>(all
    ? sql`SELECT slug, site_url, feed_url, title, subtitle, description, emoji, enabled, kind FROM weekly_sources ORDER BY created_at`
    : sql`SELECT slug, site_url, feed_url, title, subtitle, description, emoji, enabled, kind FROM weekly_sources WHERE enabled ORDER BY created_at`);
  const sources = res.rows.map(toSource);
  // `all` is Admin Tools, which edits the stored words.
  return all ? sources : sources.map((s) => (s.kind === "podcast" ? asHomily(s) : s));
}

async function listForAdmin(): Promise<WeeklySourceAdmin[]> {
  const res = await db.execute<Row>(sql`
    SELECT slug, site_url, feed_url, title, subtitle, description, emoji, enabled, kind,
           inbound_local, sender_domain, authorized_note
    FROM weekly_sources ORDER BY created_at`);
  return res.rows.map(toAdminSource);
}

/**
 * The newest posts for a source, whichever kind it is.
 *
 * THE ONE PLACE THAT BRANCHES ON KIND, so that a surface added later cannot
 * forget to. An email source's feed_url is the empty string; handing that to
 * feedPosts would fetch nothing, log a warning and return an empty list — a
 * publication with issues in the table showing as though it had never sent
 * one, which is exactly the kind of silent nothing that takes a week to spot.
 */
export async function postsForSource(src: Pick<WeeklySource, "slug" | "feedUrl" | "kind">): Promise<WeeklyPost[]> {
  if (src.kind === "email") return issuePosts(src.slug);
  // A sermon show carries no feed_url of its own here: the podcast registry
  // holds its feed, and sermonPosts puts Sunday's sermon first.
  if (src.kind === "podcast") return sermonPosts(src.slug);
  return feedPosts(src.feedUrl);
}

export async function weeklySubscriberIds(slug: string): Promise<number[]> {
  const res = await db.execute<{ user_id: number }>(sql`
    SELECT s.user_id FROM weekly_subscriptions s JOIN users u ON u.id = s.user_id
    WHERE s.slug = ${slug} AND u.push_enabled IS DISTINCT FROM false`);
  return res.rows.map((r) => Number(r.user_id));
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const RESERVED = new Set(["taize", "andrews", "latest"]);
const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

// GET /api/weeklies → the enabled sources, with `subscribed` for the caller.
router.get("/weeklies", async (req: Request, res: Response): Promise<void> => {
  const sources = await listWeeklySources();
  const userId = uid(req);
  let mine = new Set<string>();
  if (userId != null && sources.length > 0) {
    const r = await db.execute<{ slug: string }>(sql`SELECT slug FROM weekly_subscriptions WHERE user_id = ${userId}`);
    mine = new Set(r.rows.map((x) => x.slug));
  }
  res.setHeader("Cache-Control", "no-store");
  res.json(sources.map((s) => ({ ...s, subscribed: mine.has(s.slug) })));
});

// GET /api/weeklies/latest → { [slug]: newest post | null } for the enabled sources.
router.get("/weeklies/latest", async (_req: Request, res: Response): Promise<void> => {
  const sources = await listWeeklySources();
  const out: Record<string, WeeklyPost | null> = {};
  await Promise.all(sources.map(async (s) => { out[s.slug] = (await postsForSource(s))[0] ?? null; }));
  /**
   * NO EDGE CACHE WHEN A MAILED PUBLICATION IS IN THE LIST.
   *
   * A feed is re-read every fifteen minutes anyway, so caching this for
   * fifteen costs nothing. An emailed issue appears the instant the provider
   * posts it, and holding a stale "nothing yet" for a quarter of an hour is
   * the difference between a card that is there when the push lands and one
   * that isn't.
   */
  const anyEmail = sources.some((s) => s.kind === "email");
  res.setHeader("Cache-Control", anyEmail ? "no-store" : "public, max-age=900");
  res.json(out);
});

// GET /api/weeklies/:slug/posts → newest first, up to ten (the reader's "Previous").
router.get("/weeklies/:slug/posts", async (req: Request, res: Response): Promise<void> => {
  const slug = String(req.params.slug ?? "");
  const src = (await listWeeklySources()).find((s) => s.slug === slug);
  if (!src) { res.status(404).json({ error: "not found" }); return; }
  res.setHeader("Cache-Control", src.kind === "email" ? "no-store" : "public, max-age=900");
  res.json(await postsForSource(src));
});

/**
 * GET /api/weeklies/:slug/issues/:id → one mailed issue, in full.
 *
 * PUBLIC, like the posts list above and for the same reason: a parish's
 * bulletin is given to us to put in front of Phoebe's readers, and this app
 * has readers with no account at all (the device-only build). Subscribing
 * still needs an account — that writes a row — but reading does not.
 */
router.get("/weeklies/:slug/issues/:id", async (req: Request, res: Response): Promise<void> => {
  const slug = String(req.params.slug ?? "");
  const id = Number(req.params.id ?? "");
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "bad id" }); return; }
  const src = (await listWeeklySources()).find((s) => s.slug === slug);
  if (!src || src.kind !== "email") { res.status(404).json({ error: "not found" }); return; }
  const issue = await issueById(slug, id);
  if (!issue) { res.status(404).json({ error: "not found" }); return; }
  res.setHeader("Cache-Control", "public, max-age=300");
  res.json({
    id: issue.id,
    publication: { slug: src.slug, title: src.title, subtitle: src.subtitle, emoji: src.emoji },
    subject: issue.subject,
    hostedUrl: issue.hostedUrl,
    bodyText: issue.bodyText,
    received: issue.received,
  });
});

// PUT /api/weeklies/:slug/subscription { on } — follow / unfollow.
router.put("/weeklies/:slug/subscription", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId == null) { res.status(401).json({ error: "unauthorized" }); return; }
  const slug = String(req.params.slug ?? "");
  const on = !!(req.body as { on?: unknown })?.on;
  const src = (await listWeeklySources()).find((s) => s.slug === slug);
  if (!src) { res.status(404).json({ error: "not found" }); return; }
  if (on) {
    await db.execute(sql`INSERT INTO weekly_subscriptions (user_id, slug) VALUES (${userId}, ${slug}) ON CONFLICT DO NOTHING`);
  } else {
    await db.execute(sql`DELETE FROM weekly_subscriptions WHERE user_id = ${userId} AND slug = ${slug}`);
  }
  res.json({ slug, subscribed: on });
});

// ── Admin ───────────────────────────────────────────────────────────────────
async function admin(req: Request, res: Response): Promise<number | null> {
  const userId = uid(req);
  if (userId == null) { res.status(401).json({ error: "unauthorized" }); return null; }
  if (!(await isSuperAdminUser(userId))) { res.status(403).json({ error: "forbidden" }); return null; }
  return userId;
}

router.get("/admin/weeklies", async (req: Request, res: Response): Promise<void> => {
  if ((await admin(req, res)) == null) return;
  res.setHeader("Cache-Control", "no-store");
  res.json(await listForAdmin());
});

// POST /api/admin/weeklies/preview { url } → the feed, a slug, and proposed copy.
router.post("/admin/weeklies/preview", async (req: Request, res: Response): Promise<void> => {
  if ((await admin(req, res)) == null) return;
  const url = String((req.body as { url?: unknown })?.url ?? "").trim();
  if (!url) { res.status(400).json({ error: "Paste a link first." }); return; }
  try {
    const r = await resolveLink(url);
    const { proposal, by } = await proposeCopy(r.channel, r.posts);
    const slug = slugFor(r.siteUrl);
    const exists = (await listWeeklySources(true)).some((s) => s.slug === slug);
    res.json({ siteUrl: r.siteUrl, feedUrl: r.feedUrl, slug, exists, channel: r.channel, posts: r.posts.slice(0, 5), proposal, proposedBy: by });
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : "Could not read that feed." });
  }
});

// POST /api/admin/weeklies { url, slug, title, subtitle, description, emoji } → create (or update by slug).
router.post("/admin/weeklies", async (req: Request, res: Response): Promise<void> => {
  const userId = await admin(req, res);
  if (userId == null) return;
  const b = (req.body ?? {}) as Record<string, unknown>;
  const url = String(b.url ?? "").trim();
  const slug = String(b.slug ?? "").trim().toLowerCase();
  const title = String(b.title ?? "").trim().slice(0, 60);
  const subtitle = String(b.subtitle ?? "").trim().slice(0, 80);
  const description = String(b.description ?? "").trim().slice(0, 240);
  const emoji = String(b.emoji ?? "📰").trim().slice(0, 4) || "📰";
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) { res.status(400).json({ error: "That slug can't be used." }); return; }
  if (!title) { res.status(400).json({ error: "A title is needed." }); return; }
  let r;
  try { r = await resolveLink(url); } catch (err) { res.status(422).json({ error: err instanceof Error ? err.message : "Could not read that feed." }); return; }
  await db.execute(sql`
    INSERT INTO weekly_sources (slug, site_url, feed_url, title, subtitle, description, emoji, enabled, created_by, kind)
    VALUES (${slug}, ${r.siteUrl}, ${r.feedUrl}, ${title}, ${subtitle}, ${description}, ${emoji}, TRUE, ${userId}, 'feed')
    ON CONFLICT (slug) DO UPDATE SET site_url = EXCLUDED.site_url, feed_url = EXCLUDED.feed_url, title = EXCLUDED.title,
      subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, emoji = EXCLUDED.emoji, enabled = TRUE`);
  res.json((await listWeeklySources(true)).find((s) => s.slug === slug));
});

/**
 * POST /api/admin/weeklies/email — a publication with no feed, only an address.
 *
 * There is no preview step and no link to resolve: nothing exists to read
 * until the publisher's next send. The admin writes the copy themselves, and
 * `senderDomain` + `authorizedNote` are REQUIRED rather than optional —
 * the first is the only thing standing between the address and anyone who
 * learns it, and the second is the record of who said Phoebe may carry this
 * publication's words. A source with neither is the one shape of this feature
 * that shouldn't exist.
 *
 * Re-posting an existing slug EDITS the copy and leaves the address and the
 * archive alone: rotating an address silently would orphan a list the parish
 * has already been told to mail.
 */
router.post("/admin/weeklies/email", async (req: Request, res: Response): Promise<void> => {
  const userId = await admin(req, res);
  if (userId == null) return;
  const b = (req.body ?? {}) as Record<string, unknown>;
  const slug = String(b.slug ?? "").trim().toLowerCase();
  const title = String(b.title ?? "").trim().slice(0, 60);
  const subtitle = String(b.subtitle ?? "").trim().slice(0, 80);
  const description = String(b.description ?? "").trim().slice(0, 240);
  const emoji = String(b.emoji ?? "✉️").trim().slice(0, 4) || "✉️";
  const siteUrl = String(b.siteUrl ?? "").trim().slice(0, 300);
  const senderDomain = String(b.senderDomain ?? "").trim().toLowerCase().replace(/^@/, "");
  const authorizedNote = String(b.authorizedNote ?? "").trim().slice(0, 300);

  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) { res.status(400).json({ error: "That slug can't be used." }); return; }
  if (!title) { res.status(400).json({ error: "A title is needed." }); return; }
  if (!DOMAIN_RE.test(senderDomain)) { res.status(400).json({ error: "A sending domain is needed — the part after the @ in the address they send from." }); return; }
  if (authorizedNote.length < 4) { res.status(400).json({ error: "Write down who agreed Phoebe can carry this." }); return; }

  const existing = (await listForAdmin()).find((s) => s.slug === slug);
  if (existing && existing.kind !== "email") {
    res.status(409).json({ error: "A publication with that slug already reads from a feed." });
    return;
  }

  if (existing) {
    await db.execute(sql`
      UPDATE weekly_sources SET title = ${title}, subtitle = ${subtitle}, description = ${description},
        emoji = ${emoji}, site_url = ${siteUrl}, sender_domain = ${senderDomain},
        authorized_note = ${authorizedNote}, enabled = TRUE
      WHERE slug = ${slug}`);
  } else {
    await db.execute(sql`
      INSERT INTO weekly_sources (slug, site_url, feed_url, title, subtitle, description, emoji, enabled, created_by,
                                  kind, inbound_local, sender_domain, authorized_note)
      VALUES (${slug}, ${siteUrl}, '', ${title}, ${subtitle}, ${description}, ${emoji}, TRUE, ${userId},
              'email', ${newInboundLocal(slug)}, ${senderDomain}, ${authorizedNote})`);
  }
  res.json((await listForAdmin()).find((s) => s.slug === slug));
});

/** GET /api/admin/weeklies/:slug/issues → what has actually arrived. */
router.get("/admin/weeklies/:slug/issues", async (req: Request, res: Response): Promise<void> => {
  if ((await admin(req, res)) == null) return;
  const slug = String(req.params.slug ?? "");
  res.setHeader("Cache-Control", "no-store");
  res.json(await issuePosts(slug, 30));
});

/** DELETE /api/admin/weeklies/:slug/issues/:id → drop a bad delivery. */
router.delete("/admin/weeklies/:slug/issues/:id", async (req: Request, res: Response): Promise<void> => {
  if ((await admin(req, res)) == null) return;
  const slug = String(req.params.slug ?? "");
  const id = Number(req.params.id ?? "");
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "bad id" }); return; }
  await deleteIssue(slug, id);
  res.json({ ok: true });
});

router.delete("/admin/weeklies/:slug", async (req: Request, res: Response): Promise<void> => {
  if ((await admin(req, res)) == null) return;
  const slug = String(req.params.slug ?? "");
  await db.execute(sql`DELETE FROM weekly_sources WHERE slug = ${slug}`);
  res.json({ ok: true });
});

export default router;
