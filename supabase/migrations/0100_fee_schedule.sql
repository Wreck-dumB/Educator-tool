-- 0100: fee schedule with history (gap report Q5).
-- Each fee keeps every rate it has had, with the date families are first
-- charged it. Needed for: the Worker Retention Payment fee growth cap
-- (4.4% 2024-25, 4.2% 2025-26, 5.8% 2026-27, measured from when families are
-- first charged), and Reg 172 (families told at least 14 days before a fee
-- change). Rates that have taken effect can't be changed or deleted.

create table if not exists public.fee_rates (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  fee_name text not null check (char_length(fee_name) between 1 and 120),
  unit text not null check (unit in ('day', 'half_day', 'hour', 'week', 'session')),
  amount_cents int not null check (amount_cents between 0 and 10000000),
  effective_from date not null,
  families_notified_on date,
  notes text check (char_length(notes) <= 500),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (owner_user_id, fee_name, effective_from)
);
create index if not exists fee_rates_owner_idx on public.fee_rates(owner_user_id, fee_name, effective_from desc);
alter table public.fee_rates enable row level security;

create policy "Two-step login completed" on public.fee_rates as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Fee viewers can view fee rates" on public.fee_rates
  for select to authenticated using (public.can_view_fees(owner_user_id));
create policy "Managers add fee rates" on public.fee_rates
  for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')) and created_by = (select auth.uid()));
-- Only rates not yet in effect can be removed (a mistake before it starts).
create policy "Managers remove future fee rates" on public.fee_rates
  for delete to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic'))
         and effective_from > (now() at time zone 'Australia/Sydney')::date);
-- Only the "families notified" date can be filled in later.
create policy "Managers record family notice" on public.fee_rates
  for update to authenticated
  using (owner_user_id in (select public.service_owner_ids_any_time('2ic')))
  with check (owner_user_id in (select public.service_owner_ids_any_time('2ic')));

create or replace function public.guard_fee_rate_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.owner_user_id, new.fee_name, new.unit, new.amount_cents, new.effective_from, new.created_by, new.created_at)
     is distinct from (old.owner_user_id, old.fee_name, old.unit, old.amount_cents, old.effective_from, old.created_by, old.created_at) then
    raise exception 'A fee rate can''t be changed once saved. Add a new rate with a new start date instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.guard_fee_rate_update() from public, anon, authenticated;
drop trigger if exists guard_fee_rate_update on public.fee_rates;
create trigger guard_fee_rate_update before update on public.fee_rates
  for each row execute function public.guard_fee_rate_update();

create or replace function public.stamp_fee_rate()
returns trigger language plpgsql set search_path = public as $$
begin
  new.created_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
revoke execute on function public.stamp_fee_rate() from public, anon, authenticated;
drop trigger if exists stamp_fee_rate on public.fee_rates;
create trigger stamp_fee_rate before insert on public.fee_rates
  for each row execute function public.stamp_fee_rate();

alter table public.services add column if not exists receives_wrp boolean not null default false;
