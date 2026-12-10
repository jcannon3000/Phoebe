import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

/**
 * The Cottage and The Corners were added and then taken out the same day
 * (owner, 2026-12-09: "take out the new substacks"). Switched off, not
 * deleted, so anyone who followed one keeps that if it ever comes back.
 *
 * ONCE EACH: turning one back on in Admin Tools stays on.
 */
const RETIRED = ["the-cottage", "the-corners"];

export async function retirePublications(): Promise<void> {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS seeded_publications (slug TEXT PRIMARY KEY)`);
    for (const slug of RETIRED) {
      await db.execute(sql`
        WITH mark AS (
          INSERT INTO seeded_publications (slug) VALUES (${`retired:${slug}`})
          ON CONFLICT DO NOTHING RETURNING slug
        )
        UPDATE weekly_sources SET enabled = FALSE
        WHERE slug = ${slug} AND EXISTS (SELECT 1 FROM mark)
      `);
    }
  } catch (err) {
    logger.warn({ err }, "[retirePublications] failed");
  }
}
