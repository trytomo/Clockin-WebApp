-- Persistent attendance sessions: server timestamps are authoritative.
do $$ begin create type public.attendance_submission_status as enum ('draft', 'confirmed'); exception when duplicate_object then null; end $$;
alter table public.profiles add column if not exists must_change_password boolean not null default false;
alter table public.attendance_records add column if not exists work_summary text;
alter table public.attendance_records add column if not exists submission_status public.attendance_submission_status not null default 'draft';
alter table public.attendance_records add column if not exists confirmed_at timestamptz;
alter table public.attendance_records drop constraint if exists attendance_confirmation_check;
alter table public.attendance_records add constraint attendance_confirmation_check check ((submission_status = 'draft' and confirmed_at is null) or (submission_status = 'confirmed' and confirmed_at is not null and char_length(trim(coalesce(work_summary, ''))) >= 10));

create table if not exists public.attendance_breaks (
  id uuid primary key default gen_random_uuid(), attendance_id uuid not null references public.attendance_records(id) on delete restrict,
  started_at timestamptz not null default now(), ended_at timestamptz, created_at timestamptz not null default now(),
  constraint break_time_order check (ended_at is null or ended_at > started_at)
);
create unique index if not exists one_active_break_per_attendance on public.attendance_breaks(attendance_id) where ended_at is null;
create index if not exists attendance_breaks_record_idx on public.attendance_breaks(attendance_id, started_at desc);

create or replace function public.is_active_employee() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'employee' and is_active) $$;
alter table public.attendance_breaks enable row level security;
drop policy if exists "attendance_read_self_or_admin" on public.attendance_records;
create policy "attendance_read_self_or_admin" on public.attendance_records for select to authenticated using (public.is_admin() or (employee_id = auth.uid() and public.is_active_employee()));
create policy "breaks_read_self_or_admin" on public.attendance_breaks for select to authenticated using (public.is_admin() or exists(select 1 from public.attendance_records r where r.id = attendance_id and r.employee_id = auth.uid() and public.is_active_employee()));

create or replace function public.clock_out(p_latitude double precision,p_longitude double precision,p_accuracy_meters double precision,p_captured_at timestamptz) returns uuid language plpgsql security definer set search_path = public as $$ declare v_id uuid; begin
  if not public.is_active_employee() then raise exception 'Your employee account is not active.'; end if;
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 or p_accuracy_meters <= 0 or p_captured_at < now()-interval '60 seconds' or p_captured_at > now()+interval '5 seconds' then raise exception 'A fresh valid GPS reading is required.'; end if;
  select id into v_id from public.attendance_records where employee_id=auth.uid() and clock_out_at is null for update; if v_id is null then raise exception 'There is no open shift to clock out.'; end if;
  update public.attendance_breaks set ended_at=now() where attendance_id=v_id and ended_at is null;
  update public.attendance_records set clock_out_at=now(),clock_out_latitude=p_latitude,clock_out_longitude=p_longitude,clock_out_accuracy_meters=p_accuracy_meters,clock_out_captured_at=p_captured_at where id=v_id; return v_id;
end $$;
create or replace function public.start_break(p_record_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not public.is_active_employee() then raise exception 'Your employee account is not active.'; end if;
  if not exists(select 1 from public.attendance_records where id=p_record_id and employee_id=auth.uid() and clock_out_at is null) then raise exception 'Open attendance record not found.'; end if;
  insert into public.attendance_breaks(attendance_id) values(p_record_id); exception when unique_violation then raise exception 'A break is already active.';
end $$;
create or replace function public.end_break(p_record_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not public.is_active_employee() then raise exception 'Your employee account is not active.'; end if;
  update public.attendance_breaks b set ended_at=now() from public.attendance_records r where b.attendance_id=r.id and r.id=p_record_id and r.employee_id=auth.uid() and r.clock_out_at is null and b.ended_at is null;
  if not found then raise exception 'There is no active break to continue.'; end if;
end $$;
create or replace function public.save_work_summary(p_record_id uuid,p_work_summary text) returns void language plpgsql security definer set search_path=public as $$ begin
  if not public.is_active_employee() then raise exception 'Your employee account is not active.'; end if;
  update public.attendance_records set work_summary=nullif(trim(p_work_summary),'') where id=p_record_id and employee_id=auth.uid() and clock_out_at is not null and submission_status='draft';
  if not found then raise exception 'Only ended draft sessions can be edited.'; end if;
end $$;
create or replace function public.confirm_attendance(p_record_id uuid) returns void language plpgsql security definer set search_path=public as $$ begin
  if not public.is_active_employee() then raise exception 'Your employee account is not active.'; end if;
  update public.attendance_records set submission_status='confirmed',confirmed_at=now() where id=p_record_id and employee_id=auth.uid() and clock_out_at is not null and submission_status='draft' and char_length(trim(coalesce(work_summary,''))) >= 10;
  if not found then raise exception 'End the session and enter a work summary of at least 10 characters before confirmation.'; end if;
end $$;
create or replace function public.complete_first_password_change() returns void language plpgsql security definer set search_path=public as $$ begin update public.profiles set must_change_password=false where id=auth.uid(); end $$;
create or replace function public.admin_correct_attendance(p_record_id uuid,p_clock_in_at timestamptz,p_clock_out_at timestamptz,p_reason text) returns void language plpgsql security definer set search_path=public as $$ declare v_record public.attendance_records%rowtype; begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if; if char_length(trim(p_reason))<5 then raise exception 'A correction reason is required.'; end if;
  select * into v_record from public.attendance_records where id=p_record_id for update; if not found then raise exception 'Attendance record not found.'; end if;
  if p_clock_out_at is not null and p_clock_out_at<=p_clock_in_at then raise exception 'Clock out must be after clock in.'; end if;
  if exists(select 1 from public.attendance_records a where a.employee_id=v_record.employee_id and a.id<>p_record_id and a.clock_in_at<coalesce(p_clock_out_at,'infinity') and p_clock_in_at<coalesce(a.clock_out_at,'infinity')) then raise exception 'The corrected time overlaps another shift.'; end if;
  insert into public.attendance_audit_logs(attendance_id,corrected_by,reason,old_clock_in_at,new_clock_in_at,old_clock_out_at,new_clock_out_at) values(p_record_id,auth.uid(),trim(p_reason),v_record.clock_in_at,p_clock_in_at,v_record.clock_out_at,p_clock_out_at);
  update public.attendance_records set clock_in_at=p_clock_in_at,clock_out_at=p_clock_out_at,is_corrected=true,submission_status='draft',confirmed_at=null where id=p_record_id;
end $$;
revoke all on public.attendance_breaks from anon, authenticated; grant select on public.attendance_breaks to authenticated;
revoke all on function public.start_break(uuid), public.end_break(uuid), public.save_work_summary(uuid,text), public.confirm_attendance(uuid), public.complete_first_password_change() from public, anon;
grant execute on function public.start_break(uuid), public.end_break(uuid), public.save_work_summary(uuid,text), public.confirm_attendance(uuid), public.complete_first_password_change() to authenticated;
