-- Everything the Daily recap needs for one Daily, as one JSON value, from the daily_recap
-- function in supabase/schema.sql. Run it (with 48 replaced by the Daily number) through the
-- Supabase connector, save the result as {"recap": <value>} in out/recap/<n>/raw.json, then:
-- node scripts/recap/build-data.mjs out/recap/<n>
select public.daily_recap(48) as recap;
