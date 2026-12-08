-- 0078: internal functions were callable by anyone with the public API key.
--
-- Postgres grants EXECUTE to PUBLIC by default, and these SECURITY DEFINER
-- functions do no caller checks of their own:
--   grant_credits         anyone could give any centre unlimited AI credits
--   consume_credit        anyone could drain another centre's credits
--   increment_rate_limit  anyone could lock another user out of rate-limited tools
--   process_*             anyone could fire every centre's reminder/alert jobs
-- The app only calls them with the service-role key (src/lib/credits.ts,
-- src/lib/rateLimit.ts, src/lib/supabase/billing.ts, the material-alerts cron
-- and programs action) or from pg_cron, so nothing else needs them.

revoke execute on function public.grant_credits(uuid, integer, text, boolean) from public, anon, authenticated;
revoke execute on function public.consume_credit(uuid, text) from public, anon, authenticated;
revoke execute on function public.increment_rate_limit(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.process_birthday_reminders() from public, anon, authenticated;
revoke execute on function public.process_immunisation_alerts() from public, anon, authenticated;
revoke execute on function public.process_material_order_alerts() from public, anon, authenticated;

grant execute on function public.grant_credits(uuid, integer, text, boolean) to service_role;
grant execute on function public.consume_credit(uuid, text) to service_role;
grant execute on function public.increment_rate_limit(text, timestamptz) to service_role;
grant execute on function public.process_birthday_reminders() to service_role;
grant execute on function public.process_immunisation_alerts() to service_role;
grant execute on function public.process_material_order_alerts() to service_role;

-- Signed-out visitors have no reason to call these; signed-in staff still do
-- (roster and kiosk checks, device lookup).
revoke execute on function public.staff_barred_on(uuid, uuid, date) from public, anon;
revoke execute on function public.registered_device_id(uuid, text) from public, anon;
revoke execute on function public.rp_eligible(uuid, uuid) from public, anon;
