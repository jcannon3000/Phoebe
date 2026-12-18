import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";
import { SERMON_WEEKLIES } from "./sermonWeeklies";

/**
 * The three rows, added ONCE EACH.
 *
 * Same marker-table trick as retirePublications: a row an admin later edits,
 * switches off or deletes stays that way, because the seed only ever runs on
 * a slug it has not run on before. Admin Tools is the owner of these rows
 * from the moment they exist; this only puts them there.
 */
export async function seedSermonWeeklies(): Promise<void> {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS seeded_publications (slug TEXT PRIMARY KEY)`);
    for (const s of SERMON_WEEKLIES) {
      await db.execute(sql`
        WITH mark AS (
          INSERT INTO seeded_publications (slug) VALUES (${`sermon:${s.slug}`})
          ON CONFLICT DO NOTHING RETURNING slug
        )
        INSERT INTO weekly_sources (slug, site_url, feed_url, title, subtitle, description, emoji, enabled, kind)
        SELECT ${s.slug}, ${`/podcasts/show/${s.slug}`}, '', ${s.title}, ${s.subtitle}, ${s.description}, '🎙️', TRUE, 'podcast'
        FROM mark
        ON CONFLICT (slug) DO NOTHING
      `);
    }
  } catch (err) {
    logger.warn({ err }, "[seedSermonWeeklies] failed");
  }
}
