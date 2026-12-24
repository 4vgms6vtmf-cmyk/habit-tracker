-- ============================================================
--  عادتنا — Supabase schema
--  Run the whole file in: Supabase Dashboard → SQL Editor → New query → Run
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- profiles: one row per person (name + prayer-time settings)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  city          text default 'Cairo',
  country       text default 'Egypt',
  method        int  default 5,
  current_book  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ------------------------------------------------------------
-- daily_logs: one row per person per day
-- ------------------------------------------------------------
create table if not exists public.daily_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  log_date       date not null,
  gym            boolean not null default false,
  fajr           boolean not null default false,
  dhuhr          boolean not null default false,
  asr            boolean not null default false,
  maghrib        boolean not null default false,
  isha           boolean not null default false,
  adhkar         boolean not null default false,
  quran_pages    int not null default 0 check (quran_pages >= 0),
  book_title     text,
  book_pages     int not null default 0 check (book_pages >= 0),
  study_minutes  int not null default 0 check (study_minutes >= 0),
  play_minutes   int not null default 0 check (play_minutes >= 0),
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists daily_logs_user_date_idx
  on public.daily_logs (user_id, log_date desc);

-- ------------------------------------------------------------
-- updated_at bookkeeping
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists daily_logs_touch on public.daily_logs;
create trigger daily_logs_touch
  before update on public.daily_logs
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- create a profile row automatically for every new account
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- Row Level Security
--   * everybody signed in can READ both people's data
--     (this is a private 2-person app — disable sign-ups after
--      the two accounts exist, see README)
--   * each person can only WRITE their own rows
-- ------------------------------------------------------------
alter table public.profiles    enable row level security;
alter table public.daily_logs  enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists logs_select on public.daily_logs;
create policy logs_select on public.daily_logs
  for select to authenticated using (true);

drop policy if exists logs_insert_own on public.daily_logs;
create policy logs_insert_own on public.daily_logs
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists logs_update_own on public.daily_logs;
create policy logs_update_own on public.daily_logs
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists logs_delete_own on public.daily_logs;
create policy logs_delete_own on public.daily_logs
  for delete to authenticated using (user_id = auth.uid());

-- ------------------------------------------------------------
-- explicit API grants (Supabase sets these by default; harmless)
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles   to authenticated;
grant select, insert, update, delete on public.daily_logs to authenticated;
