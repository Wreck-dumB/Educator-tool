-- 0095: sleep check register (Regs 84A-84C, NSW safe sleep guidance, Red Nose).
--
-- Educators physically check every sleeping child at least every 10 minutes
-- (more often for children with risk factors) and record, AT THE TIME of the
-- check: breathing, skin and lip colour, and sleeping position. Until now the
-- app only recorded when a child fell asleep and woke up.
--
-- checked_at is always the server's clock (no back-filling a missed check),
-- and checks can't be edited or deleted: the register is evidence.

alter table public.services add column if not exists sleep_check_minutes int not null default 10
  check (sleep_check_minutes between 3 and 10);

create table if not exists public.sleep_checks (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  sleep_id uuid not null references public.daily_sleep(id) on delete restrict,
  child_id uuid not null references public.children(id) on delete restrict,
  checked_at timestamptz not null default now(),
  checked_by uuid not null default auth.uid(),
  position text not null check (position in ('back', 'side', 'tummy', 'upright')),
  breathing_ok boolean not null,
  skin_ok boolean not null,
  note text check (char_length(note) <= 500)
);
create index if not exists sleep_checks_sleep_idx on public.sleep_checks(sleep_id, checked_at desc);
create index if not exists sleep_checks_owner_time_idx on public.sleep_checks(owner_user_id, checked_at desc);
alter table public.sleep_checks enable row level security;

create policy "Two-step login completed" on public.sleep_checks as restrictive
  for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy "Staff on shift can view sleep checks" on public.sleep_checks
  for select to authenticated using (owner_user_id in (select public.service_owner_ids('staff')));
create policy "Staff on shift can record sleep checks" on public.sleep_checks
  for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids('staff'))
              and checked_by = (select auth.uid())
              and exists (select 1 from public.daily_sleep s
                          where s.id = sleep_id and s.child_id = sleep_checks.child_id
                            and s.owner_user_id = sleep_checks.owner_user_id));
create policy "Linked parent can view own child's sleep checks" on public.sleep_checks
  for select to authenticated using (is_linked_parent(child_id));
-- No update or delete policies: the register can't be changed.

-- Always the real time of the check.
create or replace function public.stamp_sleep_check()
returns trigger language plpgsql set search_path = public as $$
begin
  new.checked_at := now();
  new.checked_by := auth.uid();
  return new;
end $$;
revoke execute on function public.stamp_sleep_check() from public, anon, authenticated;
drop trigger if exists stamp_sleep_check on public.sleep_checks;
create trigger stamp_sleep_check before insert on public.sleep_checks
  for each row execute function public.stamp_sleep_check();

-- A sleep record with checks against it can't be deleted (the checks would lose their context).
-- (on delete restrict above does this; this message makes it readable.)
create or replace function public.explain_sleep_delete_block()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.sleep_checks c where c.sleep_id = old.id) then
    raise exception 'This sleep has checks recorded against it, so it can''t be removed. Add a note instead if it was entered by mistake.' using errcode = 'P0001';
  end if;
  return old;
end $$;
revoke execute on function public.explain_sleep_delete_block() from public, anon, authenticated;
drop trigger if exists explain_sleep_delete_block on public.daily_sleep;
create trigger explain_sleep_delete_block before delete on public.daily_sleep
  for each row execute function public.explain_sleep_delete_block();
