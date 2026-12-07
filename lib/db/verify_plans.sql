-- ═══ PLANS — a hand-run check, NOT a migration ══════════════════════════════
--
-- migrate.ts owns the real schema change; this file re-runs those statements
-- (they are all idempotent) and then proves, against real Postgres, the four
-- things the plans feature actually rests on:
--
--   · a DECK day stores slides and no prose          (body had to lose NOT NULL)
--   · a novena and a reading plan may be active AT ONCE
--   · a SECOND active plan of the same kind is refused by the index
--   · the day advances on COMPLETION, never with the calendar
--
-- Everything it writes happens inside a transaction that is rolled back, so it
-- leaves nothing behind. It borrows the lowest user id purely as a foreign key
-- and does not read or write anything about that account.
--
-- Run it against a DEV database:
--
--   psql -h 127.0.0.1 -d eleanor -f lib/db/verify_plans.sql
--
-- Step 7 is expected to print an ERROR — that error IS the pass.

\set ON_ERROR_STOP on
\timing off
\pset pager off

-- ═══ 1. The migration statements, exactly as migrate.ts runs them ═══════════
ALTER TABLE novenas ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'novena';
ALTER TABLE novenas ADD COLUMN IF NOT EXISTS presentation TEXT NOT NULL DEFAULT 'page';
ALTER TABLE novenas ADD COLUMN IF NOT EXISTS author TEXT;
ALTER TABLE novenas ADD COLUMN IF NOT EXISTS summary TEXT;
ALTER TABLE novena_days ADD COLUMN IF NOT EXISTS slides JSONB;
ALTER TABLE novena_days ALTER COLUMN body DROP NOT NULL;
ALTER TABLE novena_progress ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'novena';
UPDATE novena_progress p SET kind = n.kind
  FROM novenas n WHERE n.id = p.novena_id AND p.kind <> n.kind;
DROP INDEX IF EXISTS uniq_novena_progress_active_per_user;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_novena_progress_active_per_kind
  ON novena_progress (user_id, kind) WHERE status = 'active';

\echo '--- 2. columns the migration was supposed to add ---'
SELECT table_name, column_name, is_nullable
FROM information_schema.columns
WHERE (table_name = 'novenas' AND column_name IN ('kind','presentation','author','summary'))
   OR (table_name = 'novena_days' AND column_name IN ('slides','body'))
   OR (table_name = 'novena_progress' AND column_name = 'kind')
ORDER BY table_name, column_name;

\echo '--- 3. the index swap (per_kind present, per_user gone) ---'
SELECT indexname FROM pg_indexes
WHERE tablename = 'novena_progress' AND indexname LIKE 'uniq_novena_progress%'
ORDER BY indexname;

-- ═══ 4. Exercise the constraints with a throwaway plan ═══════════════════════
BEGIN;

CREATE TEMP TABLE probe AS
SELECT (SELECT MIN(id) FROM users) AS uid, 0::int AS pid;

INSERT INTO novenas (code, title, kind, presentation, day_count, archived_at)
VALUES ('__sql_probe__', 'SQL Probe Plan', 'reading_plan', 'deck', 3, NOW())
RETURNING id \gset plan_

UPDATE probe SET pid = :plan_id;

\echo '--- 5. a deck day stores slides and NO prose (body was NOT NULL before) ---'
INSERT INTO novena_days (novena_id, day_number, title, body, slides)
VALUES (:plan_id, 1, 'Probe day 1', NULL,
        '[{"type":"scripture","passage":"Abide in me.","citation":"John 15:4"}]'::jsonb);
SELECT day_number, body IS NULL AS body_is_null, jsonb_array_length(slides) AS slide_count
FROM novena_days WHERE novena_id = :plan_id;

\echo '--- 6. a novena and a reading plan may be active at once ---'
INSERT INTO novena_progress (user_id, novena_id, kind, current_day, replaces_slot, status)
SELECT uid, :plan_id, 'reading_plan', 1, NULL, 'active' FROM probe;
INSERT INTO novena_progress (user_id, novena_id, kind, current_day, replaces_slot, status)
SELECT uid, :plan_id, 'novena', 1, 'morning', 'active' FROM probe;
SELECT kind, current_day, replaces_slot FROM novena_progress
WHERE novena_id = :plan_id AND status = 'active' ORDER BY kind;

\echo '--- 7. but a SECOND active reading plan must be refused ---'
SAVEPOINT s;
\set ON_ERROR_STOP off
INSERT INTO novena_progress (user_id, novena_id, kind, current_day, status)
SELECT uid, :plan_id, 'reading_plan', 1, 'active' FROM probe;
\set ON_ERROR_STOP on
ROLLBACK TO SAVEPOINT s;
\echo '    (an error immediately above is the PASS for step 7)'

\echo '--- 8. advance-on-completion, as the route does it ---'
-- Day 1 completed today: current_day moves to 2, last_completed stamps today.
UPDATE novena_progress SET current_day = current_day + 1, last_completed_local_date = '2026-12-07'
WHERE novena_id = :plan_id AND kind = 'reading_plan' AND status = 'active';
SELECT current_day, last_completed_local_date FROM novena_progress
WHERE novena_id = :plan_id AND kind = 'reading_plan' AND status = 'active';

\echo '--- 9. eleven days away: the stamp is old, the day has NOT moved ---'
UPDATE novena_progress SET last_completed_local_date = '2026-11-26'
WHERE novena_id = :plan_id AND kind = 'reading_plan' AND status = 'active';
-- What the route computes for displayDayNumber on 2026-12-07: the stamp is not
-- today, so there is no "already done today" step-back — they resume on day 2,
-- not day 13.
SELECT current_day AS resumes_on_day,
       (last_completed_local_date = '2026-12-07') AS done_today
FROM novena_progress WHERE novena_id = :plan_id AND kind = 'reading_plan' AND status = 'active';

ROLLBACK;

\echo '--- 10. nothing left behind ---'
SELECT count(*) AS probe_plans_remaining FROM novenas WHERE code = '__sql_probe__';
