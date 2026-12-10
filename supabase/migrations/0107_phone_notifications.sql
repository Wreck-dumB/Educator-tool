-- Phone notifications (web push).
--
-- Each device someone switches notifications on for gets a row here. When a
-- parent_notifications or staff_notifications row is saved, a trigger asks the
-- app (/api/push/dispatch, via pg_net) to send that person's devices a push.
-- Doing it in the database means every place that already writes an in-app
-- notification (and any added later) also reaches phones, with no app code
-- changes at each one.
--
-- The app URL and shared secret live in Vault ('push_dispatch_url',
-- 'push_dispatch_secret'), set outside this file so the secret is never in git.

create extension if not exists pg_net with schema extensions;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  device_label text check (length(device_label) <= 120),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "See own devices" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own device" on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Remove own device" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Two-step login completed" on public.push_subscriptions as restrictive
  for all to authenticated using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

revoke all on public.push_subscriptions from anon;

-- At most 10 devices per person (oldest dropped), so a stale browser that
-- re-subscribes repeatedly can't grow the list without end.
create or replace function private.push_subscriptions_cap()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions
  where user_id = new.user_id
    and id not in (select id from public.push_subscriptions where user_id = new.user_id order by created_at desc limit 10);
  return null;
end $$;
revoke execute on function private.push_subscriptions_cap() from public, anon, authenticated;
create trigger push_subscriptions_cap after insert on public.push_subscriptions
  for each row execute function private.push_subscriptions_cap();

-- Ask the app to send the push. Never blocks or fails the notification
-- itself: any problem here is swallowed (the in-app notification still saves).
create or replace function private.push_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  _url text;
  _secret text;
begin
  if not exists (select 1 from public.push_subscriptions where user_id = new.recipient_user_id) then
    return null;
  end if;
  select decrypted_secret into _url from vault.decrypted_secrets where name = 'push_dispatch_url';
  select decrypted_secret into _secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
  if _url is null or _secret is null then
    return null;
  end if;
  perform net.http_post(
    url := _url,
    body := jsonb_build_object('table', tg_table_name, 'id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || _secret),
    timeout_milliseconds := 5000
  );
  return null;
exception when others then
  return null;
end $$;
revoke execute on function private.push_notify() from public, anon, authenticated;

create trigger push_notify after insert on public.parent_notifications
  for each row execute function private.push_notify();
create trigger push_notify after insert on public.staff_notifications
  for each row execute function private.push_notify();
