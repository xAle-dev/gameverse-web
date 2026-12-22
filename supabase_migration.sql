-- ============================================================
-- GAME VERSE — move from old one-time / lifetime access to subscriptions.
-- Run in the Game Verse Supabase SQL editor (project xhdgzkaesphmxxshxeea).
-- Adjust table/column names to your actual schema — see step 0 first.
-- ============================================================

-- 0) INSPECT what you have, so steps below target the right rows:
-- select table_name from information_schema.tables where table_schema='public';
-- select * from subscriptions limit 50;          -- or whatever your access table is called

-- 1) Make sure the columns the new site writes to exist:
alter table subscriptions add column if not exists expires_at timestamptz;
alter table subscriptions add column if not exists tier       text;
alter table subscriptions add column if not exists status     text;
alter table subscriptions add column if not exists plan       text;

-- 2) EXISTING LIFETIME BUYERS -> give them 6 months from now:
update subscriptions
set expires_at = now() + interval '6 months',
    tier       = 'paid',
    status      = 'active',
    plan        = 'legacy_6m'
where tier = 'lifetime' or plan = 'lifetime';   -- <-- change to how lifetime is flagged

-- 3) REMOVE old access (so the old Game Verse no longer unlocks):
--    expire everything that is not an active subscription / the legacy grant above.
update subscriptions
set status = 'expired'
where coalesce(status,'') <> 'active';

-- 4) If old FREE codes lived in their own table, retire them (adjust the name):
-- update free_codes set active = false;
-- delete from free_codes;              -- or hard-delete if you prefer

-- 5) (optional) read-by-UID policy so the app can see its own row:
-- alter table subscriptions enable row level security;
-- create policy "read by uid" on subscriptions for select using (true);
