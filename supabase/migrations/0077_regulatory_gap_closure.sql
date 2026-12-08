-- 0077 — Regulatory gap closure (see reports/Australian ECEC software gap analysis.md)
--
-- L1/L2  Service devices register + personal-device authorisation register
--        (National Law Part 6A, Regs 179A–179B, from 27 Feb 2026).
-- L4/L10 Child safety training types + WWCC verification on staff_compliance.
-- L9     Responsible Person in day-to-day charge time log (Regs 150, 173).
-- L11    Worker register update tracking (Regs 154A–154B).
-- L12    Regulator notices against individual staff, enforced in the roster.
-- L7/L13 Notification register: serious incidents, complaints, WWCC changes,
--        reportable conduct, mandatory reports (restricted) with due times.
-- L8     Emergency/evacuation drill log (Reg 97).
-- L16    Educational leader designation (Reg 148).
-- L17    Enrolment fields: home language, cultural background, court orders.
-- L18    Attendance signatures + immutable edit history (Reg 158).
-- L22    Policy change family-notice tracking (Reg 172, 14 days).
-- L24    Parent record access requests (Reg 177).
-- L25    Service compliance history (Reg 167).
-- L26    Volunteer/student details (Reg 149).
-- L27    Transport trips: headcounts by a non-driver, vehicle check (Regs 102B–102F).
-- L28    Complying written arrangement on enrolment.
-- L5     Retention: deletes of records the law requires to be kept are refused
--        (Reg 183; Family Assistance Law 7 yrs; Fair Work 7 yrs).
-- L6     Departed families lose portal access automatically.

-- ─── L1: service devices ──────────────────────────────────────────────────────
create table public.service_devices (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  device_type text not null default 'tablet' check (device_type in ('tablet','phone','laptop','desktop','camera','other')),
  make_model text,
  serial_number text,
  token_hash text not null unique,
  setup_declaration boolean not null default false,
  registered_by_user_id uuid not null references auth.users(id),
  registered_by_name text not null,
  registered_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  revoked_by_user_id uuid references auth.users(id),
  revoked_reason text,
  created_at timestamptz not null default now()
);
create index service_devices_owner_idx on public.service_devices (owner_user_id);
alter table public.service_devices enable row level security;
create policy "Staff can view service devices" on public.service_devices for select
  using (public.has_service_role_any_time(owner_user_id, 'staff'));
create policy "2IC+ can register devices" on public.service_devices for insert
  with check (public.has_service_role_any_time(owner_user_id, '2ic') and registered_by_user_id = auth.uid());
create policy "2IC+ can update devices" on public.service_devices for update
  using (public.has_service_role_any_time(owner_user_id, '2ic'));
-- No delete policy: the register is kept (NSW Devices Order: at least 3 years).

alter table public.observations add column if not exists photo_device_id uuid references public.service_devices(id);

-- Lets the server confirm a device token without exposing the register to RLS edge cases.
create or replace function public.registered_device_id(_owner_user_id uuid, _token_hash text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.service_devices
  where owner_user_id = _owner_user_id and token_hash = _token_hash and revoked_at is null
    and public.has_service_role_any_time(_owner_user_id, 'staff')
  limit 1;
$$;

-- ─── L2: personal device authorisations ──────────────────────────────────────
create table public.personal_device_authorisations (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('emergency_communication','family_emergency','medical_need','disability_aid','excursion_or_transport','other_prescribed')),
  purpose text not null,
  starts_on date not null,
  ends_on date,
  review_due_on date not null,
  authorised_by_user_id uuid not null references auth.users(id),
  authorised_by_name text not null,
  revoked_at timestamptz,
  revoked_by_user_id uuid references auth.users(id),
  revoked_reason text,
  created_at timestamptz not null default now()
);
create index pda_owner_idx on public.personal_device_authorisations (owner_user_id);
alter table public.personal_device_authorisations enable row level security;
create policy "2IC+ or self can view device authorisations" on public.personal_device_authorisations for select
  using (public.has_service_role_any_time(owner_user_id, '2ic') or (staff_user_id = auth.uid() and public.has_service_role_any_time(owner_user_id, 'staff')));
create policy "2IC+ can add device authorisations" on public.personal_device_authorisations for insert
  with check (public.has_service_role_any_time(owner_user_id, '2ic') and authorised_by_user_id = auth.uid());
create policy "2IC+ can update device authorisations" on public.personal_device_authorisations for update
  using (public.has_service_role_any_time(owner_user_id, '2ic'));

-- ─── L4/L10: training types + WWCC verification ──────────────────────────────
alter table public.staff_compliance drop constraint if exists staff_compliance_compliance_type_check;
alter table public.staff_compliance add constraint staff_compliance_compliance_type_check check (compliance_type in (
  'wwcc','first_aid','anaphylaxis','asthma','child_protection','child_safety_foundation','child_safety_advanced',
  'fire_safety','food_safety','other'));
alter table public.staff_compliance
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by_user_id uuid references auth.users(id),
  add column if not exists verification_method text,
  add column if not exists wwcc_status text check (wwcc_status in ('current','pending','interim_bar','suspended','cancelled','expired'));

-- ─── L16/L11: staff membership fields ────────────────────────────────────────
alter table public.staff_memberships
  add column if not exists is_educational_leader boolean not null default false,
  add column if not exists engagement_type text not null default 'direct' check (engagement_type in ('direct','agency','volunteer','student')),
  add column if not exists started_on date;
alter table public.services
  add column if not exists worker_register_updated_at timestamptz,
  add column if not exists emergency_procedures_reviewed_on date,
  add column if not exists emergency_floor_plan_displayed_on date;

-- ─── L9: Responsible Person in charge log ────────────────────────────────────
create table public.responsible_person_log (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete cascade,
  staff_name text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz not null default now()
);
create index rp_log_owner_idx on public.responsible_person_log (owner_user_id, started_at desc);
create unique index rp_log_one_open on public.responsible_person_log (owner_user_id) where ended_at is null;
alter table public.responsible_person_log enable row level security;
create policy "Staff can view RP log" on public.responsible_person_log for select
  using (public.has_service_role_any_time(owner_user_id, 'staff'));
-- Writes go through take_charge()/end_charge() only.

create or replace function public.rp_eligible(_owner_user_id uuid, _user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff_memberships sm join public.services s on s.id = sm.service_id
    where s.director_user_id = _owner_user_id and sm.user_id = _user and sm.status = 'active'
      and (sm.role = 'director' or sm.is_responsible_person)
  );
$$;

create or replace function public.take_charge()
returns void language plpgsql security definer set search_path = public as $$
declare _owner uuid := public.my_service_owner_id(); _name text;
begin
  if _owner is null or not public.rp_eligible(_owner, auth.uid()) then
    raise exception 'Only the Director or a Responsible Person can be placed in day-to-day charge';
  end if;
  select coalesce(display_name, 'Staff') into _name from public.profiles where id = auth.uid();
  update public.responsible_person_log set ended_at = now(), ended_reason = 'handed over'
    where owner_user_id = _owner and ended_at is null;
  insert into public.responsible_person_log (owner_user_id, staff_user_id, staff_name) values (_owner, auth.uid(), coalesce(_name, 'Staff'));
end $$;

create or replace function public.end_charge()
returns void language plpgsql security definer set search_path = public as $$
declare _owner uuid := public.my_service_owner_id();
begin
  update public.responsible_person_log set ended_at = now(), ended_reason = 'ended'
    where owner_user_id = _owner and ended_at is null
      and (staff_user_id = auth.uid() or public.has_service_role_any_time(_owner, 'director'));
end $$;

-- Ending a shift on the kiosk also ends being in charge.
create or replace function public.end_charge_on_signout()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.signed_out_at is not null and old.signed_out_at is null then
    update public.responsible_person_log set ended_at = new.signed_out_at, ended_reason = 'signed out'
      where owner_user_id = new.owner_user_id and staff_user_id = new.user_id and ended_at is null;
  end if;
  return new;
end $$;
create trigger staff_attendance_end_charge after update on public.staff_attendance
  for each row execute function public.end_charge_on_signout();

-- ─── L12: regulator notices against staff ────────────────────────────────────
create table public.staff_regulator_notices (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete cascade,
  notice_type text not null check (notice_type in ('suspension','prohibition','supervision_required','training_required','other')),
  issued_on date not null,
  effective_from date not null,
  effective_to date,
  details text,
  recorded_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index srn_owner_idx on public.staff_regulator_notices (owner_user_id);
alter table public.staff_regulator_notices enable row level security;
create policy "2IC+ or self can view regulator notices" on public.staff_regulator_notices for select
  using (public.has_service_role_any_time(owner_user_id, '2ic') or (staff_user_id = auth.uid() and public.has_service_role_any_time(owner_user_id, 'staff')));
create policy "Director can record regulator notices" on public.staff_regulator_notices for insert
  with check (public.has_service_role_any_time(owner_user_id, 'director') and recorded_by_user_id = auth.uid());
create policy "Director can update regulator notices" on public.staff_regulator_notices for update
  using (public.has_service_role_any_time(owner_user_id, 'director'));

-- True when a suspension/prohibition stops this person working on that date.
create or replace function public.staff_barred_on(_owner_user_id uuid, _user uuid, _date date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff_regulator_notices n
    where n.owner_user_id = _owner_user_id and n.staff_user_id = _user
      and n.notice_type in ('suspension','prohibition')
      and n.effective_from <= _date and (n.effective_to is null or n.effective_to >= _date)
  ) or exists (
    select 1 from public.staff_compliance c
    where c.owner_user_id = _owner_user_id and c.staff_user_id = _user and c.compliance_type = 'wwcc'
      and c.wwcc_status in ('interim_bar','suspended','cancelled')
  );
$$;

-- ─── L7/L13: notification register ───────────────────────────────────────────
create table public.regulatory_notifications (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in (
    'serious_incident','abuse_allegation','complaint_serious_incident','complaint_breach',
    'wwcc_status_change','reportable_conduct','mandatory_report','change_of_circumstances',
    'infectious_disease','other')),
  title text not null,
  details text,
  became_aware_at timestamptz not null,
  due_at timestamptz not null,
  notify_body text not null,
  child_incident_id uuid references public.child_incident_reports(id) on delete set null,
  complaint_id uuid references public.complaint_records(id) on delete set null,
  restricted boolean not null default false,
  lodged_at timestamptz,
  lodged_by_user_id uuid references auth.users(id),
  lodgement_reference text,
  lodgement_method text,
  outcome_notes text,
  created_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index regnotif_owner_idx on public.regulatory_notifications (owner_user_id, due_at);
alter table public.regulatory_notifications enable row level security;
create policy "Staff can view notifications (restricted: Director + author)" on public.regulatory_notifications for select
  using (public.has_service_role(owner_user_id, 'staff')
    and (not restricted or created_by_user_id = auth.uid() or public.has_service_role_any_time(owner_user_id, 'director')));
create policy "Staff can raise notifications" on public.regulatory_notifications for insert
  with check (public.has_service_role(owner_user_id, 'staff') and created_by_user_id = auth.uid());
create policy "Author or 2IC+ can update notifications" on public.regulatory_notifications for update
  using ((created_by_user_id = auth.uid() and public.has_service_role(owner_user_id, 'staff'))
    or (public.has_service_role_any_time(owner_user_id, '2ic') and (not restricted or public.has_service_role_any_time(owner_user_id, 'director'))));

-- ─── L8: emergency drills ────────────────────────────────────────────────────
create table public.emergency_drills (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  drill_date date not null,
  drill_type text not null check (drill_type in ('evacuation','lockdown','shelter_in_place','other')),
  scenario text,
  start_time time,
  duration_minutes int,
  children_present int,
  staff_present int,
  all_accounted_for boolean not null default true,
  issues text,
  improvements text,
  conducted_by_name text not null,
  recorded_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index drills_owner_idx on public.emergency_drills (owner_user_id, drill_date desc);
alter table public.emergency_drills enable row level security;
create policy "Staff can view drills" on public.emergency_drills for select using (public.has_service_role_any_time(owner_user_id, 'staff'));
create policy "Staff can record drills" on public.emergency_drills for insert
  with check (public.has_service_role_any_time(owner_user_id, 'staff') and recorded_by_user_id = auth.uid());
create policy "2IC+ can update drills" on public.emergency_drills for update using (public.has_service_role_any_time(owner_user_id, '2ic'));

-- ─── L25: compliance history ─────────────────────────────────────────────────
create table public.service_compliance_history (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  event_date date not null,
  event_type text not null check (event_type in ('approval_amendment','condition','compliance_notice','direction','emergency_action_notice','enforceable_undertaking','suspension','infringement','prosecution','rating','other')),
  summary text not null,
  issued_by text,
  reference text,
  resolved_on date,
  recorded_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.service_compliance_history enable row level security;
create policy "Staff can view compliance history" on public.service_compliance_history for select using (public.has_service_role_any_time(owner_user_id, 'staff'));
create policy "Director can record compliance history" on public.service_compliance_history for insert
  with check (public.has_service_role_any_time(owner_user_id, 'director') and recorded_by_user_id = auth.uid());
create policy "Director can update compliance history" on public.service_compliance_history for update using (public.has_service_role_any_time(owner_user_id, 'director'));

-- ─── L24: parent record access requests ──────────────────────────────────────
create table public.record_access_requests (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  requested_by_user_id uuid not null references auth.users(id) on delete cascade,
  records_requested text not null,
  status text not null default 'open' check (status in ('open','provided','partly_provided','refused')),
  response_notes text,
  responded_at timestamptz,
  responded_by_user_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.record_access_requests enable row level security;
create policy "Requester can view own access requests" on public.record_access_requests for select
  using (requested_by_user_id = auth.uid());
create policy "2IC+ can view access requests" on public.record_access_requests for select
  using (public.has_service_role(owner_user_id, '2ic'));
create policy "Linked parent can request access" on public.record_access_requests for insert
  with check (requested_by_user_id = auth.uid() and exists (
    select 1 from public.parent_child_links l join public.children c on c.id = l.child_id
    where l.parent_user_id = auth.uid() and l.child_id = record_access_requests.child_id and c.owner_user_id = record_access_requests.owner_user_id));
create policy "2IC+ can respond to access requests" on public.record_access_requests for update
  using (public.has_service_role(owner_user_id, '2ic'));

-- ─── L27: transport trips ────────────────────────────────────────────────────
create table public.transport_trips (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  trip_date date not null,
  purpose text not null,
  vehicle text not null,
  driver_name text not null,
  risk_assessment_id uuid references public.risk_assessments(id) on delete set null,
  children_count int not null,
  departed_at timestamptz,
  departure_headcount int,
  departure_checked_by_name text,
  arrived_at timestamptz,
  arrival_headcount int,
  arrival_checked_by_name text,
  vehicle_checked_empty boolean not null default false,
  vehicle_checked_by_name text,
  notes text,
  recorded_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (departure_checked_by_name is null or departure_checked_by_name <> driver_name),
  check (arrival_checked_by_name is null or arrival_checked_by_name <> driver_name)
);
alter table public.transport_trips enable row level security;
create policy "Staff can view transport" on public.transport_trips for select using (public.has_service_role(owner_user_id, 'staff'));
create policy "Staff can record transport" on public.transport_trips for insert
  with check (public.has_service_role(owner_user_id, 'staff') and recorded_by_user_id = auth.uid());
create policy "Staff can update transport" on public.transport_trips for update using (public.has_service_role(owner_user_id, 'staff'));

-- ─── L17/L28: enrolment fields ───────────────────────────────────────────────
alter table public.children
  add column if not exists home_language text,
  add column if not exists cultural_background text,
  add column if not exists atsi_status text check (atsi_status in ('aboriginal','torres_strait_islander','both','neither','not_stated')),
  add column if not exists court_orders_held boolean not null default false,
  add column if not exists court_order_details text,
  add column if not exists cwa_confirmed_at timestamptz,
  add column if not exists cwa_confirmed_by_name text,
  add column if not exists cwa_reference text,
  add column if not exists family_access_revoked_at timestamptz;
alter table public.child_contacts add column if not exists can_authorise_transport boolean not null default false;

-- ─── L18: attendance signatures + immutable history ──────────────────────────
alter table public.attendance_records
  add column if not exists signed_in_signature text,
  add column if not exists signed_out_signature text,
  add column if not exists signed_in_relationship text,
  add column if not exists signed_out_relationship text,
  add column if not exists client_action_id text;
create unique index if not exists attendance_client_action_uniq on public.attendance_records (client_action_id) where client_action_id is not null;

create table public.attendance_record_history (
  id bigserial primary key,
  attendance_id uuid not null,
  owner_user_id uuid not null,
  changed_at timestamptz not null default now(),
  changed_by uuid,
  operation text not null,
  old_row jsonb,
  new_row jsonb
);
alter table public.attendance_record_history enable row level security;
create policy "2IC+ can view attendance history" on public.attendance_record_history for select
  using (public.has_service_role(owner_user_id, '2ic'));

create or replace function public.log_attendance_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.attendance_record_history (attendance_id, owner_user_id, changed_by, operation, old_row, new_row)
  values (coalesce(new.id, old.id), coalesce(new.owner_user_id, old.owner_user_id), auth.uid(), tg_op,
    case when tg_op = 'INSERT' then null else to_jsonb(old) - 'signed_in_signature' - 'signed_out_signature' end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) - 'signed_in_signature' - 'signed_out_signature' end);
  return coalesce(new, old);
end $$;
create trigger attendance_history_trg after insert or update or delete on public.attendance_records
  for each row execute function public.log_attendance_change();

-- ─── L22: policy family notice ───────────────────────────────────────────────
alter table public.policies
  add column if not exists families_notified_at timestamptz,
  add column if not exists change_effective_from date,
  add column if not exists change_summary text;

-- ─── L26: volunteers & students (Reg 149) ────────────────────────────────────
alter table public.visitor_log
  add column if not exists address text,
  add column if not exists date_of_birth date;

-- ─── L5: retention locks ─────────────────────────────────────────────────────
create or replace function public.retention_exempt(_owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(current_setting('sparkplay.purge_ok', true), '') = 'on'
      or not exists (select 1 from public.services where director_user_id = _owner)
      or exists (select 1 from public.services where director_user_id = _owner and is_demo);
$$;

create or replace function public.enforce_record_retention()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  keep_until timestamptz;
  dob date;
  ended timestamptz;
  basis text;
begin
  if public.retention_exempt(old.owner_user_id) then return old; end if;
  -- A record entered by mistake can be removed the same day.
  if old.created_at > now() - interval '24 hours' then return old; end if;

  case tg_table_name
    when 'child_incident_reports' then
      select date_of_birth into dob from public.children where id = old.child_id;
      keep_until := coalesce(dob::timestamptz, old.occurred_at) + interval '25 years';
      basis := 'until the child turns 25 (Reg 183)';
    when 'staff_incident_reports' then
      keep_until := old.occurred_at + interval '7 years'; basis := '7 years (WHS / Reg 183)';
    when 'medication_administration_log' then
      select enrolment_ended_at into ended from public.children where id = old.child_id;
      keep_until := coalesce(ended, 'infinity'::timestamptz) + interval '3 years';
      basis := '3 years after the child last attended (Reg 183)';
    when 'attendance_records' then
      keep_until := old.date::timestamptz + interval '7 years'; basis := '7 years (Family Assistance Law)';
    when 'staff_attendance' then
      keep_until := old.date::timestamptz + interval '7 years'; basis := '7 years (Fair Work records)';
    when 'complaint_records' then
      keep_until := old.received_at + interval '3 years'; basis := '3 years (Reg 183)';
    when 'staff_compliance' then
      keep_until := old.created_at + interval '3 years'; basis := '3 years (Reg 183)';
    when 'excursions' then
      keep_until := old.excursion_date::timestamptz + interval '3 years'; basis := '3 years (Reg 183)';
    when 'children' then
      keep_until := '-infinity';
      if exists (select 1 from public.child_incident_reports where child_id = old.id) then
        keep_until := coalesce(old.date_of_birth::timestamptz, now()) + interval '25 years';
        basis := 'incident records must be kept until the child turns 25 (Reg 183)';
      end if;
      if exists (select 1 from public.attendance_records where child_id = old.id)
         or exists (select 1 from public.medication_administration_log where child_id = old.id) then
        keep_until := greatest(keep_until, coalesce(old.enrolment_ended_at, 'infinity'::timestamptz) + interval '7 years');
        basis := coalesce(basis, 'attendance must be kept 7 years after enrolment ends (Family Assistance Law)');
      end if;
      if keep_until > now() and old.enrolment_ended_at is null then
        raise exception 'This child has records the law requires you to keep. End the enrolment instead of deleting the child.' using errcode = 'P0001';
      end if;
    else
      keep_until := old.created_at + interval '3 years'; basis := '3 years (Reg 183)';
  end case;

  if keep_until > now() then
    raise exception 'This record must be kept % and cannot be deleted before %.', basis, to_char(keep_until, 'DD Mon YYYY') using errcode = 'P0001';
  end if;
  return old;
end $$;

do $$
declare t text;
begin
  foreach t in array array['child_incident_reports','staff_incident_reports','medication_administration_log',
    'attendance_records','staff_attendance','complaint_records','staff_compliance','excursions','children',
    'regulatory_notifications','emergency_drills','transport_trips','responsible_person_log',
    'personal_device_authorisations','service_devices','staff_regulator_notices','service_compliance_history']
  loop
    execute format('drop trigger if exists retention_lock on public.%I', t);
    execute format('create trigger retention_lock before delete on public.%I for each row execute function public.enforce_record_retention()', t);
  end loop;
end $$;

-- ─── L6: departed families lose access ───────────────────────────────────────
-- Called daily by /api/compliance-cron. 14 days' grace after the enrolment
-- ends (final statements, goodbye photos), then the links go.
create or replace function public.revoke_departed_family_access(_grace_days int default 14)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with gone as (
    select id from public.children
    where enrolment_ended_at is not null
      and enrolment_ended_at < now() - make_interval(days => _grace_days)
  ), del as (
    delete from public.parent_child_links l using gone where l.child_id = gone.id returning l.child_id
  )
  select count(*) into n from del;
  update public.children set family_access_revoked_at = now()
    where enrolment_ended_at is not null and enrolment_ended_at < now() - make_interval(days => _grace_days)
      and family_access_revoked_at is null;
  return n;
end $$;
revoke execute on function public.revoke_departed_family_access(int) from public, anon, authenticated;

alter table public.child_contact_submissions add column if not exists can_authorise_transport boolean not null default false;

-- L14: media consent is re-confirmed every 12 months.
create or replace function public.accept_media_consent(_version text default '1.0')
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
  set media_consent_at = now(), media_consent_version = _version
  where id = auth.uid() and (media_consent_at is null or media_consent_at < now() - interval '365 days');
end;
$$;
