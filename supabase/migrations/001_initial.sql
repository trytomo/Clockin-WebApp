create extension if not exists pgcrypto;

do $$ begin
  create type public.user_role as enum ('admin', 'employee');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 100),
  role public.user_role not null default 'employee',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.profiles(id) on delete restrict,
  clock_in_at timestamptz not null,
  clock_in_latitude double precision not null check (clock_in_latitude between -90 and 90),
  clock_in_longitude double precision not null check (clock_in_longitude between -180 and 180),
  clock_in_accuracy_meters double precision not null check (clock_in_accuracy_meters > 0),
  clock_in_captured_at timestamptz not null,
  clock_out_at timestamptz,
  clock_out_latitude double precision check (clock_out_latitude between -90 and 90),
  clock_out_longitude double precision check (clock_out_longitude between -180 and 180),
  clock_out_accuracy_meters double precision check (clock_out_accuracy_meters > 0),
  clock_out_captured_at timestamptz,
  is_corrected boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_clock_order check (clock_out_at is null or clock_out_at > clock_in_at),
  constraint attendance_clock_out_gps check (
    (clock_out_at is null and clock_out_latitude is null and clock_out_longitude is null and clock_out_accuracy_meters is null and clock_out_captured_at is null)
    or
    (clock_out_at is not null and clock_out_latitude is not null and clock_out_longitude is not null and clock_out_accuracy_meters is not null and clock_out_captured_at is not null)
    or
    (is_corrected and clock_out_at is not null and clock_out_latitude is null and clock_out_longitude is null and clock_out_accuracy_meters is null and clock_out_captured_at is null)
  )
);

create unique index if not exists one_open_attendance_per_employee
  on public.attendance_records(employee_id) where clock_out_at is null;
create index if not exists attendance_employee_clock_in_idx
  on public.attendance_records(employee_id, clock_in_at desc);
create index if not exists attendance_clock_in_idx
  on public.attendance_records(clock_in_at desc);

create table if not exists public.attendance_audit_logs (
  id uuid primary key default gen_random_uuid(),
  attendance_id uuid not null references public.attendance_records(id) on delete restrict,
  corrected_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null check (char_length(reason) between 5 and 500),
  old_clock_in_at timestamptz not null,
  new_clock_in_at timestamptz not null,
  old_clock_out_at timestamptz,
  new_clock_out_at timestamptz,
  corrected_at timestamptz not null default now()
);

create index if not exists attendance_audit_record_idx
  on public.attendance_audit_logs(attendance_id, corrected_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
drop trigger if exists attendance_set_updated_at on public.attendance_records;
create trigger attendance_set_updated_at before update on public.attendance_records
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)), 'employee')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active = true);
$$;

alter table public.profiles enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_audit_logs enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "attendance_read_self_or_admin" on public.attendance_records;
create policy "attendance_read_self_or_admin" on public.attendance_records for select to authenticated
using (employee_id = auth.uid() or public.is_admin());

drop policy if exists "audit_admin_read" on public.attendance_audit_logs;
create policy "audit_admin_read" on public.attendance_audit_logs for select to authenticated
using (public.is_admin());

create or replace function public.clock_in(
  p_latitude double precision, p_longitude double precision,
  p_accuracy_meters double precision, p_captured_at timestamptz
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null or not exists(select 1 from public.profiles where id = v_user and role = 'employee' and is_active) then raise exception 'Your employee account is not active.'; end if;
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 or p_accuracy_meters <= 0 then raise exception 'A valid GPS reading is required.'; end if;
  if p_captured_at < now() - interval '60 seconds' or p_captured_at > now() + interval '5 seconds' then raise exception 'GPS reading is stale.'; end if;
  if exists(select 1 from public.attendance_records where employee_id = v_user and clock_out_at is null) then raise exception 'You are already clocked in.'; end if;
  insert into public.attendance_records (employee_id, clock_in_at, clock_in_latitude, clock_in_longitude, clock_in_accuracy_meters, clock_in_captured_at)
  values (v_user, now(), p_latitude, p_longitude, p_accuracy_meters, p_captured_at) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.clock_out(
  p_latitude double precision, p_longitude double precision,
  p_accuracy_meters double precision, p_captured_at timestamptz
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null or not exists(select 1 from public.profiles where id = v_user and role = 'employee' and is_active) then raise exception 'Your employee account is not active.'; end if;
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 or p_accuracy_meters <= 0 then raise exception 'A valid GPS reading is required.'; end if;
  if p_captured_at < now() - interval '60 seconds' or p_captured_at > now() + interval '5 seconds' then raise exception 'GPS reading is stale.'; end if;
  select id into v_id from public.attendance_records where employee_id = v_user and clock_out_at is null for update;
  if v_id is null then raise exception 'There is no open shift to clock out.'; end if;
  update public.attendance_records set clock_out_at = now(), clock_out_latitude = p_latitude, clock_out_longitude = p_longitude, clock_out_accuracy_meters = p_accuracy_meters, clock_out_captured_at = p_captured_at where id = v_id;
  return v_id;
end;
$$;

create or replace function public.admin_correct_attendance(
  p_record_id uuid, p_clock_in_at timestamptz, p_clock_out_at timestamptz, p_reason text
) returns void language plpgsql security definer set search_path = public as $$
declare v_record public.attendance_records%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  if char_length(trim(p_reason)) < 5 then raise exception 'A correction reason is required.'; end if;
  if p_clock_out_at is not null and p_clock_out_at <= p_clock_in_at then raise exception 'Clock out must be after clock in.'; end if;
  select * into v_record from public.attendance_records where id = p_record_id for update;
  if not found then raise exception 'Attendance record not found.'; end if;
  if exists(
    select 1 from public.attendance_records a
    where a.employee_id = v_record.employee_id and a.id <> p_record_id
      and a.clock_in_at < coalesce(p_clock_out_at, 'infinity'::timestamptz)
      and p_clock_in_at < coalesce(a.clock_out_at, 'infinity'::timestamptz)
  ) then raise exception 'The corrected time overlaps another shift.'; end if;
  insert into public.attendance_audit_logs (attendance_id, corrected_by, reason, old_clock_in_at, new_clock_in_at, old_clock_out_at, new_clock_out_at)
  values (p_record_id, auth.uid(), trim(p_reason), v_record.clock_in_at, p_clock_in_at, v_record.clock_out_at, p_clock_out_at);
  update public.attendance_records set clock_in_at = p_clock_in_at, clock_out_at = p_clock_out_at, is_corrected = true,
    clock_out_latitude = case when p_clock_out_at is null then null else clock_out_latitude end,
    clock_out_longitude = case when p_clock_out_at is null then null else clock_out_longitude end,
    clock_out_accuracy_meters = case when p_clock_out_at is null then null else clock_out_accuracy_meters end,
    clock_out_captured_at = case when p_clock_out_at is null then null else clock_out_captured_at end
  where id = p_record_id;
end;
$$;

create or replace function public.prevent_audit_mutation()
returns trigger language plpgsql as $$ begin raise exception 'Attendance audit logs are immutable.'; end; $$;
drop trigger if exists attendance_audit_immutable on public.attendance_audit_logs;
create trigger attendance_audit_immutable before update or delete on public.attendance_audit_logs
for each row execute function public.prevent_audit_mutation();

revoke all on public.profiles from anon, authenticated;
revoke all on public.attendance_records from anon, authenticated;
revoke all on public.attendance_audit_logs from anon, authenticated;
grant select on public.attendance_records to authenticated;
grant select on public.attendance_audit_logs to authenticated;
grant select on public.profiles to authenticated;
grant update(is_active) on public.profiles to authenticated;
revoke all on function public.clock_in(double precision, double precision, double precision, timestamptz) from public, anon;
revoke all on function public.clock_out(double precision, double precision, double precision, timestamptz) from public, anon;
revoke all on function public.admin_correct_attendance(uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.clock_in(double precision, double precision, double precision, timestamptz) to authenticated;
grant execute on function public.clock_out(double precision, double precision, double precision, timestamptz) to authenticated;
grant execute on function public.admin_correct_attendance(uuid, timestamptz, timestamptz, text) to authenticated;
