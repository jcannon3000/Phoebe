import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

/**
 * Publications the owner asked for by name (2026-12-09: "do these" — The
 * Cottage and The Corners), put into the same table Admin Tools writes to.
 *
 * ONCE EACH. The mark is kept apart from the row, so removing one in Admin
 * Tools stays removed instead of coming back at the next deploy.
 */
const PUBLICATIONS = [
  {
    slug: "the-cottage",
    siteUrl: "https://dianabutlerbass.substack.com",
    title: "The Cottage",
    subtitle: "Diana Butler Bass",
    description: "Reflections on faith, culture and spirit from Diana Butler Bass",
    emoji: "🏡",
  },
  {
    slug: "the-corners",
    siteUrl: "https://thecorners.substack.com",
    title: "The Corners",
    subtitle: "Nadia Bolz-Weber",
    description: "Sermons, blessings and essays from Nadia Bolz-Weber",
    emoji: "🕯️",
  },
];

export async function seedPublications(): Promise<void> {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS seeded_publications (slug TEXT PRIMARY KEY)`);
    for (const p of PUBLICATIONS) {
      // One statement, so the mark can't be left behind without its row.
      await db.execute(sql`
        WITH mark AS (
          INSERT INTO seeded_publications (slug) VALUES (${p.slug})
          ON CONFLICT DO NOTHING RETURNING slug
        )
        INSERT INTO weekly_sources (slug, site_url, feed_url, title, subtitle, description, emoji, enabled)
        SELECT ${p.slug}, ${p.siteUrl}, ${`${p.siteUrl}/feed`}, ${p.title}, ${p.subtitle}, ${p.description}, ${p.emoji}, TRUE
        FROM mark
        ON CONFLICT (slug) DO NOTHING
      `);
    }
  } catch (err) {
    // A missing publication is not worth failing to boot over.
    logger.warn({ err }, "[seedPublications] failed");
  }
}
