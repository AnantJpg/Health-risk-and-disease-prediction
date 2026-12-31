-- =====================================================================
-- cadence. — Supabase PostgreSQL Initial Schema & Row-Level Security
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. User Profiles (extends auth.users; holds role for RBAC)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own non-role fields" on public.profiles;
create policy "Users can update own non-role fields"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Automatically create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. Cohort Reservations (B2B Clinic Waitlist — NO patient PHI stored)
-- ---------------------------------------------------------------------
create table if not exists public.cohort_reservations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  work_email text not null unique check (char_length(work_email) between 5 and 180),
  panel_focus text not null check (panel_focus in ('coronary', 'metabolic', 'renal', 'full')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'waitlist')),
  notes text not null default '' check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cohort_reservations_created_at
  on public.cohort_reservations (created_at desc);

create index if not exists idx_cohort_reservations_status
  on public.cohort_reservations (status);

-- Lock down table completely from direct anon/browser access.
-- All writes & reads go through Netlify Functions (service role) OR verified admin policies.
alter table public.cohort_reservations enable row level security;

drop policy if exists "Admins can manage reservations" on public.cohort_reservations;
create policy "Admins can manage reservations"
  on public.cohort_reservations for all
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ));

-- Atomic reservation RPC prevents race conditions from overbooking past seat cap
create or replace function public.reserve_cohort_seat(
  p_full_name text,
  p_work_email text,
  p_panel_focus text,
  p_total_seats integer default 40
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_work_email));
  v_name text := trim(p_full_name);
  v_active_count integer;
  v_status text := 'pending';
  v_row public.cohort_reservations;
begin
  -- Serialize concurrent seat reservations safely inside this transaction
  perform pg_advisory_xact_lock(7240915);

  if exists (select 1 from public.cohort_reservations where lower(work_email) = v_email) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_EMAIL');
  end if;

  select count(*)::integer
    into v_active_count
    from public.cohort_reservations
    where status in ('pending', 'approved');

  if v_active_count >= p_total_seats then
    return jsonb_build_object(
      'ok', false,
      'code', 'COHORT_FULL',
      'spotsLeft', 0,
      'reservedSeats', v_active_count
    );
  end if;

  insert into public.cohort_reservations (full_name, work_email, panel_focus, status)
  values (v_name, v_email, p_panel_focus, v_status)
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'reservation', jsonb_build_object(
      'id', v_row.id,
      'full_name', v_row.full_name,
      'work_email', v_row.work_email,
      'panel_focus', v_row.panel_focus,
      'status', v_row.status,
      'created_at', v_row.created_at
    ),
    'reservedSeats', v_active_count + 1,
    'spotsLeft', greatest(0, p_total_seats - (v_active_count + 1))
  );
end;
$$;

revoke all on function public.reserve_cohort_seat(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_cohort_seat(text, text, text, integer) to service_role;

-- ---------------------------------------------------------------------
-- 3. Saved Risk Preview Assessments (Per-user private records)
--    NOTE: Educational preview profiles only — do NOT store real PHI.
-- ---------------------------------------------------------------------
create table if not exists public.saved_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  age integer not null check (age between 18 and 110),
  sbp integer not null check (sbp between 70 and 250),
  apob integer not null check (apob between 20 and 300),
  hba1c numeric(3,1) not null check (hba1c between 3.5 and 15.0),
  hrv integer not null check (hrv between 5 and 200),
  five_year_risk numeric(5,2) not null check (five_year_risk between 0 and 100),
  ten_year_risk numeric(5,2) not null check (ten_year_risk between 0 and 100),
  primary_driver text not null check (char_length(primary_driver) between 1 and 60),
  risk_band text not null check (risk_band in ('LOW', 'MODERATE', 'ELEVATED')),
  created_at timestamptz not null default now()
);

create index if not exists idx_saved_assessments_user_created
  on public.saved_assessments (user_id, created_at desc);

alter table public.saved_assessments enable row level security;

drop policy if exists "Users read own assessments" on public.saved_assessments;
create policy "Users read own assessments"
  on public.saved_assessments for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own assessments" on public.saved_assessments;
create policy "Users insert own assessments"
  on public.saved_assessments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own assessments" on public.saved_assessments;
create policy "Users delete own assessments"
  on public.saved_assessments for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Serverless Rate Limiting (IP + route hash, no raw IP exposed)
-- ---------------------------------------------------------------------
create table if not exists public.api_rate_limits (
  key_hash text not null,
  window_start timestamptz not null,
  hit_count integer not null default 1,
  primary key (key_hash, window_start)
);

alter table public.api_rate_limits enable row level security;
-- No public/anon/authenticated policies — strictly service_role only.

create or replace function public.check_rate_limit(
  p_key_hash text,
  p_max_hits integer default 8,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  -- Occasional light cleanup of expired buckets (> 1 day old)
  delete from public.api_rate_limits where window_start < now() - interval '1 day';

  insert into public.api_rate_limits (key_hash, window_start, hit_count)
  values (p_key_hash, v_bucket, 1)
  on conflict (key_hash, window_start)
  do update set hit_count = public.api_rate_limits.hit_count + 1
  returning hit_count into v_hits;

  return v_hits <= p_max_hits;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------
-- 5. Helper: Promote your own account to Admin (run manually after signup!)
-- ---------------------------------------------------------------------
-- update public.profiles set role = 'admin' where email = 'you@yourdomain.com';

-- ---------------------------------------------------------------------
-- 6. Explicit Data API grants for the server-side secret key
--    RLS policies and SQL table privileges are separate controls.
--    Only service_role receives table access; browser roles receive none.
-- ---------------------------------------------------------------------
grant usage on schema public to service_role;
grant select on public.profiles to service_role;
grant select, insert, update, delete on public.cohort_reservations to service_role;
grant select, insert, delete on public.saved_assessments to service_role;
grant select, insert, update, delete on public.api_rate_limits to service_role;
